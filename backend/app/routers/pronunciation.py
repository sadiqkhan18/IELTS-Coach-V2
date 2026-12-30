"""Protected Pronunciation Lab with a transparent proxy capability."""

from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.config import get_settings
from app.models.learning_activity_event import LearningActivityEvent
from app.models.practice_session import PracticeSession
from app.models.user import User
from app.schemas.pronunciation import PronunciationAssessmentResponse, PronunciationStatusResponse
from app.schemas.research_integration import PronunciationEvidenceResponse
from app.schemas.speech import SpeechAnalysisResponse
from app.services.security import get_current_user
from app.services.cloud_consent import has_cloud_ai_consent
from app.services.cloud_quota import CloudQuotaExceeded, estimated_wav_seconds, reserve_if_cloud_enabled
from app.speech.recording_storage import persist_recording, resolve_recording
from app.speech.audio_service import AudioInputError, save_audio_upload
from app.speech.mfa_service import MFAService
from app.services.alignment_jobs import AlignmentJobBusy, alignment_jobs
from app.speech.pronunciation_service import analyze_audio_pronunciation, analyze_speaking
from app.speech.stt_service import SpeechServiceError, WhisperSTTService
from app.services.research_integration_service import build_pronunciation_evidence

router = APIRouter(prefix="/pronunciation", tags=["pronunciation"])
stt_service = WhisperSTTService()
mfa_service = MFAService()


def _status() -> PronunciationStatusResponse:
    mfa = mfa_service.status()
    return PronunciationStatusResponse(
        capability=mfa["capability"] if mfa["capability"] in {"proxy_only", "phoneme_ready_not_activated", "phoneme_boundaries_only"} else "proxy_only",
        phoneme_level=bool(mfa.get("phoneme_alignment_available", False)),
        phoneme_correctness_available=False,
        message=str(mfa["message"]),
        mfa=mfa,
    )


@router.get("/status", response_model=PronunciationStatusResponse)
def pronunciation_status(_: User = Depends(get_current_user)) -> PronunciationStatusResponse:
    return _status()


@router.get("/catalogue", response_model=PronunciationEvidenceResponse)
def pronunciation_catalogue(_: User = Depends(get_current_user)) -> PronunciationEvidenceResponse:
    """Return general practice prompts; personal weakness ranking is withheld."""

    return PronunciationEvidenceResponse.model_validate(build_pronunciation_evidence())


@router.post("/analyze", response_model=PronunciationAssessmentResponse)
async def analyze_pronunciation(
    file: UploadFile = File(...),
    reference_text: str = Form(..., min_length=1, max_length=10_000),
    reference_variant: str = Form(default="british"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PronunciationAssessmentResponse:
    if reference_variant not in {"british", "american"}:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Unsupported reference pronunciation variant")
    temporary_path: Path | None = None
    try:
        temporary_path = await save_audio_upload(file)
        cloud_consent = has_cloud_ai_consent(db, current_user.id)
        try:
            reserve_if_cloud_enabled(db, current_user.id, cloud_consent, estimated_wav_seconds(temporary_path))
        except CloudQuotaExceeded as exc:
            raise HTTPException(status_code=429, detail=str(exc), headers={"Retry-After": str(exc.retry_after_seconds)}) from exc
        transcription = await stt_service.transcribe_async(temporary_path, "en", cloud_consent)
        transcript = str(transcription.get("text", "")).strip()
        if not transcript:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="No speech detected; the recording was not assessed")
        analysis = SpeechAnalysisResponse.model_validate(analyze_speaking(
            reference_text=reference_text,
            transcript_text=transcript,
            word_timings=transcription.get("words", []),
            duration_seconds=transcription.get("duration_seconds"),
        ))
        analysis.transcription_provider = str(transcription.get("provider", "faster_whisper"))
        duration = round(float(analysis.duration_seconds or 0))
        recording_path = persist_recording(temporary_path, current_user.id)
        recording_file = resolve_recording(recording_path, current_user.id)
        if recording_file is not None:
            analysis.pronunciation = analyze_audio_pronunciation(
                recording_file,
                reference_text,
                get_settings().mfa_request_timeout_seconds,
            )
        session = PracticeSession(
            user_id=current_user.id,
            skill="speaking",
            score=None,
            duration_seconds=duration,
            response_text=transcript,
            feedback={
                "overall_band": None,
                "summary": "Pronunciation Lab feedback only; no pronunciation band was assigned.",
                "criteria": [{"name": "Word alignment and timing", "score": None, "comment": "Transcript/timing evidence; forced alignment boundaries are not pronunciation correctness scores."}],
                "strengths": analysis.strengths,
                "improvements": analysis.improvements,
                "grammar_notes": [], "vocabulary_notes": [],
                "evaluator_source": "pronunciation_transcript_timing_proxy",
                "assessment_status": "feedback_only",
                "uncertainty": str(analysis.pronunciation.get("message") or "Accent and recording conditions can affect transcript and timing signals."),
                "recording_path": recording_path,
            },
        )
        db.add(session)
        db.flush()
        db.add(LearningActivityEvent(
            user_id=current_user.id, event_type="session_completed", skill="speaking", activity_id="pronunciation-lab",
            practice_session_id=session.id, duration_seconds=duration, score=None,
            event_metadata={"source": "pronunciation_mfa_wav2vec2_research_runtime", "reference_variant": reference_variant, "phoneme_level": bool(analysis.pronunciation.get("phoneme_level")), "phoneme_evidence_available": bool(analysis.pronunciation.get("phoneme_evidence_available")), "alignment_only": True, "phoneme_correctness_available": False},
        ))
        db.commit()
        db.refresh(session)
        return PronunciationAssessmentResponse(
            session_id=session.id,
            assessment_status="proxy",
            capability="proxy_only",
            reference_variant=reference_variant,
            limitation="Transcript, MFA boundaries and optional Wav2Vec2 native predictions are returned when the configured local runtimes succeed. They remain research evidence only; they do not verify phoneme errors, assign an IELTS pronunciation band, or produce an official result.",
            analysis=analysis,
            forced_alignment=None,
            alignment_job_id=_submit_alignment_job(current_user.id, recording_path, reference_text),
            recording_url=f"/pronunciation/history/{session.id}/recording",
        )
    except AudioInputError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except SpeechServiceError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    finally:
        if temporary_path and temporary_path.exists():
            temporary_path.unlink()


def _submit_alignment_job(user_id: int, recording_path: str, reference_text: str) -> str | None:
    try:
        recording_file = resolve_recording(recording_path, user_id)
        if recording_file is None:
            return None
        return alignment_jobs.submit(user_id, "pronunciation", recording_file, reference_text)
    except AlignmentJobBusy:
        return None


@router.get("/history/{session_id}/recording")
def pronunciation_recording(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> FileResponse:
    session = db.scalar(
        select(PracticeSession).where(
            PracticeSession.id == session_id,
            PracticeSession.user_id == current_user.id,
            PracticeSession.skill == "speaking",
        )
    )
    if not session or not session.feedback or not session.feedback.get("recording_path"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pronunciation recording not found")
    path = resolve_recording(str(session.feedback["recording_path"]), current_user.id)
    if not path:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pronunciation recording not found")
    return FileResponse(path, media_type="application/octet-stream", filename=path.name)
