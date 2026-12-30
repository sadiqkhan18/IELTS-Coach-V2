"""Speech transcription and synthesis endpoints."""

from pathlib import Path
from tempfile import NamedTemporaryFile
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.ai.groq_service import GroqService
from app.config import get_settings
from app.database.session import get_db
from app.schemas.speech import AlignmentJobResponse, SpeechAnalysisResponse, SpeechStatus, SynthesisRequest, TranscriptionResponse
from app.services.alignment_jobs import AlignmentJobForbidden, AlignmentJobNotFound, alignment_jobs
from app.speech.audio_service import AudioInputError, save_audio_upload
from app.speech.mfa_service import MFAService
from app.speech.pronunciation_service import analyze_speaking
from app.speech.stt_service import SpeechServiceError, WhisperSTTService
from app.speech.tts_service import PiperTTSService
from app.speech.wav2vec2_service import status as wav2vec2_status
from app.models.user import User
from app.services.security import get_current_user
from app.services.cloud_consent import has_cloud_ai_consent
from app.services.cloud_quota import CloudQuotaExceeded, estimated_wav_seconds, reserve_if_cloud_enabled

router = APIRouter(tags=["speech"])
stt_service = WhisperSTTService()
tts_service = PiperTTSService()
mfa_service = MFAService()


def _alignment_error(exc: Exception) -> HTTPException:
    if isinstance(exc, AlignmentJobForbidden):
        return HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc))
    if isinstance(exc, AlignmentJobNotFound):
        return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))


@router.get("/status", response_model=SpeechStatus)
def speech_status() -> SpeechStatus:
    settings = get_settings()
    groq = {
        "enabled": settings.groq_enabled,
        "model": settings.groq_whisper_model,
        **(GroqService().status() if settings.groq_enabled else {"configured": bool(settings.groq_api_key), "api_available": False, "model_available": False, "models": []}),
    }
    # Keep this endpoint safe for dashboards and readiness checks: status must
    # not invoke optional MFA model discovery or load a speech model.
    return SpeechStatus(
        whisper=stt_service.status(),
        piper=tts_service.status(),
        mfa=mfa_service.status(probe_models=False),
        wav2vec2=wav2vec2_status(),
        groq=groq,
    )


@router.post("/transcribe", response_model=TranscriptionResponse)
async def transcribe_audio(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TranscriptionResponse:
    temporary_path: Path | None = None
    try:
        temporary_path = await save_audio_upload(file)
        cloud_consent = has_cloud_ai_consent(db, current_user.id)
        try:
            reserve_if_cloud_enabled(db, current_user.id, cloud_consent, estimated_wav_seconds(temporary_path))
        except CloudQuotaExceeded as exc:
            raise HTTPException(status_code=429, detail=str(exc), headers={"Retry-After": str(exc.retry_after_seconds)}) from exc
        result = await stt_service.transcribe_async(temporary_path, "en", cloud_consent)
        return TranscriptionResponse.model_validate(result)
    except AudioInputError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except SpeechServiceError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    finally:
        if temporary_path and temporary_path.exists():
            temporary_path.unlink()


@router.post("/analyze", response_model=SpeechAnalysisResponse)
async def analyze_speech(
    file: UploadFile = File(...),
    reference_text: str = Form(..., min_length=1, max_length=10_000),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SpeechAnalysisResponse:
    """Transcribe a recording and score it against a supplied practice prompt."""

    temporary_path: Path | None = None
    try:
        temporary_path = await save_audio_upload(file)
        cloud_consent = has_cloud_ai_consent(db, current_user.id)
        try:
            reserve_if_cloud_enabled(db, current_user.id, cloud_consent, estimated_wav_seconds(temporary_path))
        except CloudQuotaExceeded as exc:
            raise HTTPException(status_code=429, detail=str(exc), headers={"Retry-After": str(exc.retry_after_seconds)}) from exc
        transcription = await stt_service.transcribe_async(temporary_path, "en", cloud_consent)
        result = analyze_speaking(
            reference_text=reference_text,
            transcript_text=str(transcription.get("text", "")),
            word_timings=transcription.get("words", []),
            duration_seconds=transcription.get("duration_seconds"),
        )
        response = SpeechAnalysisResponse.model_validate(result)
        response.transcription_provider = str(transcription.get("provider", "faster_whisper"))
        return response
    except AudioInputError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except SpeechServiceError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    finally:
        if temporary_path and temporary_path.exists():
            temporary_path.unlink()


@router.post("/synthesize")
def synthesize_speech(
    payload: SynthesisRequest,
    _: User = Depends(get_current_user),
) -> FileResponse:
    temporary_file = NamedTemporaryFile(prefix="ielts-coach-", suffix=".wav", delete=False)
    temporary_path = Path(temporary_file.name)
    temporary_file.close()
    try:
        tts_service.synthesize(payload.text, temporary_path)
    except SpeechServiceError as exc:
        if temporary_path.exists():
            temporary_path.unlink()
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    return FileResponse(temporary_path, media_type="audio/wav", filename="ielts-coach-speech.wav")


@router.get("/alignment/{job_id}", response_model=AlignmentJobResponse)
def alignment_status(job_id: str, current_user: User = Depends(get_current_user)) -> AlignmentJobResponse:
    try:
        return AlignmentJobResponse.model_validate(alignment_jobs.get(job_id, current_user.id))
    except (AlignmentJobForbidden, AlignmentJobNotFound) as exc:
        if isinstance(exc, AlignmentJobNotFound) and "restarted" in str(exc):
            payload = {
                "job_id": job_id,
                "skill": "reading",
                "status": "interrupted",
                "created_at": datetime.now(timezone.utc),
                "updated_at": datetime.now(timezone.utc),
                "expires_at": datetime.now(timezone.utc),
                "error": str(exc),
            }
            return AlignmentJobResponse.model_validate(payload)
        raise _alignment_error(exc) from exc


@router.delete("/alignment/{job_id}", response_model=AlignmentJobResponse)
def cancel_alignment(job_id: str, current_user: User = Depends(get_current_user)) -> AlignmentJobResponse:
    try:
        return AlignmentJobResponse.model_validate(alignment_jobs.cancel(job_id, current_user.id))
    except (AlignmentJobForbidden, AlignmentJobNotFound) as exc:
        raise _alignment_error(exc) from exc
