"""Protected, voice-first IELTS Speaking Examiner endpoints."""

from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.config import get_settings
from app.models.learning_activity_event import LearningActivityEvent
from app.models.practice_session import PracticeSession
from app.models.user import User
from app.schemas.speaking import (
    SpeakingCatalogResponse,
    SpeakingDetailedFeedback,
    SpeakingExaminerResponse,
    SpeakingFollowUpRequest,
    SpeakingFollowUpResponse,
    SpeakingHistoryItem,
    SpeakingMistakeCreate,
    SpeakingMistakeRead,
    SpeakingMockCompleteRequest,
    SpeakingMockCompleteResponse,
)
from app.schemas.pronunciation import ForcedAlignmentEvidence
from app.services.alignment_jobs import AlignmentJobBusy, alignment_jobs
from app.schemas.speech import SpeechAnalysisResponse
from app.services.module_catalog import SPEAKING_PARTS
from app.services.speaking_catalog import SPEAKING_CATALOG
from app.services.security import get_current_user
from app.services.cloud_consent import has_cloud_ai_consent
from app.services.cloud_quota import CloudQuotaExceeded, estimated_wav_seconds, reserve_if_cloud_enabled
from app.services.speaking_examiner_service import evaluate_speaking_attempt
from app.services.speaking_detail_service import (
    detect_fillers,
    detect_filler_events,
    detect_grammar_findings,
    generate_follow_up,
    generate_sample_answer,
    vocabulary_analysis,
)
from app.speech.audio_service import AudioInputError, save_audio_upload
from app.speech.recording_storage import persist_recording, resolve_recording
from app.speech.pronunciation_service import analyze_audio_pronunciation, analyze_speaking
from app.services.vocabulary_catalog import upsert_vocabulary_record
from app.speech.stt_service import SpeechServiceError, WhisperSTTService

router = APIRouter(prefix="/speaking", tags=["speaking"])
stt_service = WhisperSTTService()


def _valid_prompt(part_number: int, prompt: str) -> bool:
    if prompt in {item["prompt"] for items in SPEAKING_CATALOG.values() for item in items if item["part"] == part_number}:
        return True
    part = next((item for item in SPEAKING_PARTS if item["part"] == part_number), None)
    if part is None:
        return False
    return prompt in part["questions"] or prompt == part.get("cue_card") or prompt in part.get("cue_cards", [])


def _score_unavailable_reason(analysis: SpeechAnalysisResponse, criteria: list[dict[str, object]]) -> str | None:
    missing = [str(item.get("name")) for item in criteria if item.get("score") is None and item.get("name")]
    if not missing:
        return None
    evidence_message = str(analysis.pronunciation.get("message") or "The required evidence was not available in this attempt.")
    return (
        "Overall Speaking band withheld because the following required criterion(s) lack sufficient validated evidence: "
        f"{', '.join(missing)}. {evidence_message}"
    )


def _evaluate_transcript(
    *, part: int, prompt: str, transcript: str, word_timings: list[dict[str, object]],
    duration_seconds: float | None, recording_path: str | None, db: Session, current_user: User,
    forced_alignment: ForcedAlignmentEvidence | None = None,
    transcription_provider: str = "faster_whisper",
    cloud_consent: bool = False,
    existing_session: PracticeSession | None = None,
) -> SpeakingExaminerResponse:
    analysis = SpeechAnalysisResponse.model_validate(analyze_speaking(
        reference_text=prompt,
        transcript_text=transcript,
        word_timings=word_timings,
        duration_seconds=duration_seconds,
    ))
    if recording_path:
        recording_file = resolve_recording(recording_path, current_user.id)
        if recording_file is not None:
            # This is deliberately transcript-driven MFA evidence: the spoken
            # transcript is the known text for this attempt. The native model
            # output remains research-only and cannot unlock an IELTS band.
            pronunciation_evidence = analyze_audio_pronunciation(
                recording_file,
                transcript,
                get_settings().mfa_request_timeout_seconds,
            )
            if pronunciation_evidence.get("phoneme_evidence_available"):
                analysis.pronunciation = pronunciation_evidence
            else:
                analysis.pronunciation = {
                    **analysis.pronunciation,
                    **pronunciation_evidence,
                }
    if forced_alignment:
        analysis.pronunciation = {
            "method": "montreal_forced_aligner",
            "phoneme_level": forced_alignment.phoneme_level,
            "phoneme_correctness_available": False,
            "capability": "phoneme_boundaries_only",
            "message": forced_alignment.message,
        }
    analysis.transcription_provider = transcription_provider
    evaluation = evaluate_speaking_attempt(transcript, analysis, cloud_consent)
    # These are independent, optional coaching enrichments.  Running them in
    # parallel keeps a consented cloud-backed Speaking response inside the
    # bounded request window (each provider call already has its own timeout),
    # while preserving the existing fallback behavior if either call fails.
    with ThreadPoolExecutor(max_workers=2, thread_name_prefix="speaking-detail") as executor:
        sample_future = executor.submit(generate_sample_answer, part, prompt, cloud_consent)
        follow_up_future = executor.submit(generate_follow_up, part, prompt, transcript, cloud_consent)
        sample_answer, sample_source, sample_sources = sample_future.result()
        follow_up_questions, follow_up_source, follow_up_sources = follow_up_future.result()
    filler_words = detect_fillers(transcript)
    grammar_findings = detect_grammar_findings(transcript)
    details = SpeakingDetailedFeedback(
        pronunciation=analysis.pronunciation,
        grammar_findings=grammar_findings,
        fluency={
            "fluency_score": analysis.fluency_score,
            "alignment_score": analysis.alignment_score,
            "pause_count": analysis.pause_count,
            "status": "transcript_and_timing_evidence",
        },
        filler_words=filler_words,
        filler_events=detect_filler_events(transcript, word_timings),
        speaking_speed_wpm=analysis.pace_wpm,
        vocabulary=vocabulary_analysis(transcript),
        sample_answer=sample_answer,
        sample_answer_status=sample_source if sample_source in {"qwen3", "groq"} else "unavailable",
        follow_up_questions=follow_up_questions,
        follow_up_source=follow_up_source,
        rag_sources=[*sample_sources, *follow_up_sources],
        recording_available=recording_path is not None,
        model_versions={"stt": f"{transcription_provider}:{get_settings().groq_whisper_model if transcription_provider == 'groq_whisper' else (get_settings().whisper_model_path or 'unconfigured')}", "llm": f"sample={sample_source};follow_up={follow_up_source}", "pronunciation": str(analysis.pronunciation.get("method", "unavailable"))},
    )
    feedback = evaluation.as_dict()
    score_available_at = datetime.now(timezone.utc).isoformat() if evaluation.overall_band is not None else None
    score_unavailable_reason = _score_unavailable_reason(analysis, evaluation.criteria)
    assessment_status = "estimated" if evaluation.overall_band is not None else "feedback_only"
    feedback.update({
        "assessment_status": assessment_status,
        "uncertainty": score_unavailable_reason,
        "score_unavailable_reason": score_unavailable_reason,
        "speech_analysis": analysis.model_dump(),
        "part": part,
        "prompt": prompt,
        "details": details.model_dump(),
        "recording_path": recording_path,
        "assessment_id": f"speaking-part-{part}",
        "assessment_type": "speaking_examiner",
        "scoring_method": "validated_four_criterion_coaching_estimate" if evaluation.overall_band is not None else "criterion_coaching_with_pronunciation_gate",
        "score_available_at": score_available_at,
        "recording_url": f"/speaking/history/{existing_session.id}/recording" if existing_session and recording_path else None,
        "last_analyzed_at": datetime.now(timezone.utc).isoformat(),
    })
    duration = float(analysis.duration_seconds or 0)
    session = existing_session
    if session is None:
        session = PracticeSession(
            user_id=current_user.id,
            skill="speaking",
            score=evaluation.overall_band,
            duration_seconds=round(duration),
            response_text=transcript,
            feedback=feedback,
        )
        db.add(session)
        db.flush()
    else:
        session.score = evaluation.overall_band
        session.duration_seconds = round(duration)
        session.response_text = transcript
        session.feedback = feedback
        # Reanalysis replaces only the old automatically detected grammar
        # findings. Learner-saved difficult-word events are retained.
        prior_grammar_events = db.scalars(
            select(LearningActivityEvent).where(
                LearningActivityEvent.practice_session_id == session.id,
                LearningActivityEvent.event_type == "speaking_mistake",
            )
        ).all()
        for prior_event in prior_grammar_events:
            if (prior_event.event_metadata or {}).get("category") == "grammar":
                db.delete(prior_event)

    feedback["recording_url"] = f"/speaking/history/{session.id}/recording" if recording_path else None
    session.feedback = feedback

    session_event = db.scalar(
        select(LearningActivityEvent).where(
            LearningActivityEvent.practice_session_id == session.id,
            LearningActivityEvent.event_type == "session_completed",
        ).order_by(LearningActivityEvent.occurred_at.desc())
    ) if existing_session is not None else None
    event_metadata = {
        "source": "speaking_examiner",
        "part": part,
        "assessment_status": assessment_status,
        "phoneme_level": bool(analysis.pronunciation.get("phoneme_level")),
        "phoneme_correctness_available": bool(analysis.pronunciation.get("phoneme_correctness_available")),
        "recording_available": recording_path is not None,
        "score_unavailable_reason": score_unavailable_reason,
        "reanalysis": existing_session is not None,
    }
    if session_event is None:
        db.add(LearningActivityEvent(
            user_id=current_user.id,
            event_type="session_completed",
            skill="speaking",
            activity_id=f"speaking-examiner-part-{part}",
            practice_session_id=session.id,
            duration_seconds=round(duration),
            score=evaluation.overall_band,
            event_metadata=event_metadata,
        ))
    else:
        session_event.duration_seconds = round(duration)
        session_event.score = evaluation.overall_band
        session_event.event_metadata = {**(session_event.event_metadata or {}), **event_metadata}
    for finding in grammar_findings:
        db.add(LearningActivityEvent(
            user_id=current_user.id,
            event_type="speaking_mistake",
            skill="speaking",
            activity_id=f"speaking-grammar-{part}",
            practice_session_id=session.id,
            event_metadata={
                "part": part, "prompt": prompt, "category": "grammar", "evidence": finding.get("evidence", ""),
                "correction": finding.get("correction", ""), "character_start": finding.get("character_start"),
                "character_end": finding.get("character_end"), "transcript": transcript,
                "recording_url": f"/speaking/history/{session.id}/recording" if recording_path else None,
            },
        ))
    db.commit()
    db.refresh(session)
    return SpeakingExaminerResponse(
        part=part, prompt=prompt, session_id=session.id, transcript=transcript,
        duration_seconds=analysis.duration_seconds, feedback=feedback,
        speech_analysis=analysis, details=details, word_timings=word_timings,
        recording_url=f"/speaking/history/{session.id}/recording" if recording_path else None,
        forced_alignment=forced_alignment,
    )


@router.get("/catalog", response_model=SpeakingCatalogResponse)
def speaking_catalog(_: User = Depends(get_current_user)) -> SpeakingCatalogResponse:
    return SpeakingCatalogResponse(
        part_1_count=len(SPEAKING_CATALOG["part_1"]), part_2_count=len(SPEAKING_CATALOG["part_2"]), part_3_count=len(SPEAKING_CATALOG["part_3"]),
        part_1=SPEAKING_CATALOG["part_1"], part_2=SPEAKING_CATALOG["part_2"], part_3=SPEAKING_CATALOG["part_3"],
    )


@router.post("/evaluate", response_model=SpeakingExaminerResponse, status_code=201)
async def evaluate_speaking(
    part: int = Form(..., ge=1, le=3),
    prompt: str = Form(..., min_length=10, max_length=5_000),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SpeakingExaminerResponse:
    if not _valid_prompt(part, prompt):
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Prompt is not in the Speaking examiner catalog")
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
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="No speech detected; the attempt was not graded")
        recording_path = persist_recording(temporary_path, current_user.id)
        response = _evaluate_transcript(
            part=part, prompt=prompt, transcript=transcript,
            word_timings=list(transcription.get("words", [])),
            duration_seconds=transcription.get("duration_seconds"),
            recording_path=recording_path, db=db, current_user=current_user,
            transcription_provider=str(transcription.get("provider", "faster_whisper")),
            cloud_consent=cloud_consent,
        )
        response.alignment_job_id = _submit_alignment_job(current_user.id, recording_path, prompt)
        return response
    except AudioInputError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except SpeechServiceError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    finally:
        if temporary_path and temporary_path.exists():
            temporary_path.unlink()


@router.post("/history/{session_id}/reanalyze", response_model=SpeakingExaminerResponse)
async def reanalyze_speaking(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SpeakingExaminerResponse:
    """Re-run STT and Speaking coaching on one saved recording in place.

    The existing PracticeSession is updated rather than creating another
    history record. This keeps Dashboard, History, and reports consistent with
    the latest evidence while retaining the original recording and completion
    timestamp.
    """

    session = db.scalar(
        select(PracticeSession).where(
            PracticeSession.id == session_id,
            PracticeSession.user_id == current_user.id,
            PracticeSession.skill == "speaking",
        )
    )
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Speaking session not found")
    feedback = session.feedback or {}
    recording_path = str(feedback.get("recording_path") or "")
    recording_file = resolve_recording(recording_path, current_user.id) if recording_path else None
    if recording_file is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Speaking reanalysis is unavailable because this saved session has no accessible recording.",
        )
    part = feedback.get("part")
    prompt = str(feedback.get("prompt") or "")
    if part not in {1, 2, 3} or not _valid_prompt(int(part), prompt):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Speaking reanalysis is unavailable because the saved prompt or Part metadata is invalid.",
        )
    cloud_consent = has_cloud_ai_consent(db, current_user.id)
    try:
        try:
            reserve_if_cloud_enabled(db, current_user.id, cloud_consent, estimated_wav_seconds(recording_file))
        except CloudQuotaExceeded as exc:
            raise HTTPException(status_code=429, detail=str(exc), headers={"Retry-After": str(exc.retry_after_seconds)}) from exc
        transcription = await stt_service.transcribe_async(recording_file, "en", cloud_consent)
        transcript = str(transcription.get("text", "")).strip()
        if not transcript:
            raise HTTPException(status_code=422, detail="No speech detected in the saved recording; the session was not changed.")
        response = _evaluate_transcript(
            part=int(part),
            prompt=prompt,
            transcript=transcript,
            word_timings=list(transcription.get("words", [])),
            duration_seconds=transcription.get("duration_seconds"),
            recording_path=recording_path,
            db=db,
            current_user=current_user,
            transcription_provider=str(transcription.get("provider", "faster_whisper")),
            cloud_consent=cloud_consent,
            existing_session=session,
        )
        response.alignment_job_id = _submit_alignment_job(current_user.id, recording_path, prompt)
        return response
    except HTTPException:
        raise
    except SpeechServiceError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc


def _submit_alignment_job(user_id: int, recording_path: str, reference_text: str) -> str | None:
    try:
        recording_file = resolve_recording(recording_path, user_id)
        if recording_file is None:
            return None
        return alignment_jobs.submit(user_id, "speaking", recording_file, reference_text)
    except AlignmentJobBusy:
        return None


@router.post("/evaluate-text", response_model=SpeakingExaminerResponse, status_code=201)
def evaluate_speaking_text(
    part: int = Form(..., ge=1, le=3),
    prompt: str = Form(..., min_length=10, max_length=5_000),
    transcript: str = Form(..., min_length=1, max_length=10_000),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SpeakingExaminerResponse:
    """Optional no-audio fallback; it explicitly keeps pronunciation unavailable."""

    if not _valid_prompt(part, prompt):
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Prompt is not in the Speaking examiner catalog")
    response = _evaluate_transcript(
        part=part, prompt=prompt, transcript=transcript.strip(), word_timings=[],
        duration_seconds=None, recording_path=None, db=db, current_user=current_user,
    )
    response.feedback.uncertainty = "Manual transcript fallback used; audio transcription, playback, and pronunciation evidence are unavailable."
    response.details.recording_available = False
    return response


@router.post("/follow-up", response_model=SpeakingFollowUpResponse)
def speaking_follow_up(payload: SpeakingFollowUpRequest, _: User = Depends(get_current_user)) -> SpeakingFollowUpResponse:
    if not _valid_prompt(payload.part, payload.prompt):
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Prompt is not in the Speaking examiner catalog")
    questions, source, sources = generate_follow_up(payload.part, payload.prompt, payload.transcript)
    return SpeakingFollowUpResponse(questions=questions, source=source, rag_sources=sources)


@router.post("/mock/complete", response_model=SpeakingMockCompleteResponse, status_code=201)
def complete_speaking_mock(
    payload: SpeakingMockCompleteRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SpeakingMockCompleteResponse:
    for turn in payload.turns:
        if not _valid_prompt(turn.part, turn.prompt):
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Mock turn is not in the Speaking catalog")
    if payload.attempt_id and hasattr(db, "scalars"):
        prior_sessions = db.scalars(select(PracticeSession).where(PracticeSession.user_id == current_user.id, PracticeSession.skill == "speaking")).all()
        prior = next((session for session in prior_sessions if (session.feedback or {}).get("mock_attempt_id") == payload.attempt_id), None)
        if prior and (prior.feedback or {}).get("mock_summary"):
            return SpeakingMockCompleteResponse.model_validate(prior.feedback["mock_summary"])
    audio_turns = sum(turn.evidence_mode == "audio" for turn in payload.turns)
    text_only_turns = len(payload.turns) - audio_turns
    available_scores = [turn.score for turn in payload.turns if turn.score is not None and turn.evidence_mode == "audio"]
    mean_band = round(sum(available_scores) / len(available_scores), 1) if audio_turns == len(payload.turns) and available_scores else None
    assessment_status = "estimated" if audio_turns == len(payload.turns) else "feedback_only"
    summary = f"Completed {len(payload.turns)} Speaking mock turns: {audio_turns} audio-backed and {text_only_turns} text-only."
    uncertainty = "Text-only turns provide transcript feedback only. Pronunciation correctness is unavailable; timing and MFA boundaries remain coaching evidence, not a verified pronunciation score."
    if db is None:
        return SpeakingMockCompleteResponse(session_id=0, turn_count=len(payload.turns), audio_turns=audio_turns, text_only_turns=text_only_turns, duration_seconds=payload.duration_seconds, assessment_status=assessment_status, available_scoring_criteria=["Fluency and coherence", "Lexical resource", "Grammatical range and accuracy"], pronunciation_status="alignment_evidence_only" if audio_turns else "unavailable", mean_coaching_band=mean_band, summary=summary, uncertainty=uncertainty)
    result = SpeakingMockCompleteResponse(session_id=0, turn_count=len(payload.turns), audio_turns=audio_turns, text_only_turns=text_only_turns, duration_seconds=payload.duration_seconds, assessment_status=assessment_status, available_scoring_criteria=["Fluency and coherence", "Lexical resource", "Grammatical range and accuracy"], pronunciation_status="alignment_evidence_only" if audio_turns else "unavailable", mean_coaching_band=mean_band, summary=summary, uncertainty=uncertainty)
    session = PracticeSession(
        user_id=current_user.id, skill="speaking", score=mean_band, duration_seconds=payload.duration_seconds,
        response_text="\n\n".join(turn.transcript for turn in payload.turns if turn.transcript),
        feedback={"mock_attempt_id": payload.attempt_id, "mock_summary": result.model_dump(mode="json"), "assessment_status": assessment_status, "available_scoring_criteria": result.available_scoring_criteria, "pronunciation_status": result.pronunciation_status, "turns": [turn.model_dump(mode="json") for turn in payload.turns]},
    )
    db.add(session)
    db.flush()
    result.session_id = session.id
    session.feedback["mock_summary"] = result.model_dump(mode="json")
    db.add(LearningActivityEvent(user_id=current_user.id, event_type="session_completed", skill="speaking", activity_id="speaking-full-mock", practice_session_id=session.id, duration_seconds=payload.duration_seconds, score=mean_band, event_metadata={"source": "speaking_full_mock", "audio_turns": audio_turns, "text_only_turns": text_only_turns, "turn_count": len(payload.turns), "assessment_status": assessment_status}))
    db.commit()
    db.refresh(session)
    return result


@router.get("/history", response_model=list[SpeakingHistoryItem])
def speaking_history(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> list[SpeakingHistoryItem]:
    sessions = db.scalars(
        select(PracticeSession).where(PracticeSession.user_id == current_user.id, PracticeSession.skill == "speaking").order_by(PracticeSession.completed_at.desc()).limit(20)
    ).all()
    history: list[SpeakingHistoryItem] = []
    for session in sessions:
        feedback = session.feedback or {}
        history.append(SpeakingHistoryItem(
            session_id=session.id,
            part=feedback.get("part") if feedback.get("part") in {1, 2, 3} else None,
            prompt=str(feedback.get("prompt", "Speaking practice")),
            transcript=session.response_text or "",
            score=session.score,
            duration_seconds=session.duration_seconds,
            completed_at=session.completed_at.isoformat(),
            recording_url=f"/speaking/history/{session.id}/recording" if feedback.get("recording_path") else None,
            score_unavailable_reason=feedback.get("score_unavailable_reason") if session.score is None else None,
        ))
    return history


@router.get("/mistakes", response_model=list[SpeakingMistakeRead])
def speaking_mistakes(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> list[SpeakingMistakeRead]:
    events = db.scalars(select(LearningActivityEvent).where(LearningActivityEvent.user_id == current_user.id, LearningActivityEvent.skill == "speaking", LearningActivityEvent.event_type == "speaking_mistake").order_by(LearningActivityEvent.occurred_at.desc()).limit(50)).all()
    return [SpeakingMistakeRead(id=event.id, session_id=event.practice_session_id, part=event.event_metadata.get("part"), prompt=event.event_metadata.get("prompt", ""), category=event.event_metadata.get("category", "unknown"), evidence=event.event_metadata.get("evidence", ""), correction=event.event_metadata.get("correction", ""), character_start=event.event_metadata.get("character_start"), character_end=event.event_metadata.get("character_end"), occurred_at=event.occurred_at.isoformat()) for event in events]


@router.post("/mistakes", response_model=SpeakingMistakeRead, status_code=201)
def save_speaking_difficult_word(payload: SpeakingMistakeCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> SpeakingMistakeRead:
    session = db.scalar(select(PracticeSession).where(PracticeSession.id == payload.session_id, PracticeSession.user_id == current_user.id, PracticeSession.skill == "speaking"))
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Speaking session not found")
    event = LearningActivityEvent(user_id=current_user.id, event_type="speaking_mistake", skill="speaking", activity_id=f"speaking-word-{payload.word.casefold()}", practice_session_id=session.id, event_metadata={"part": (session.feedback or {}).get("part"), "prompt": (session.feedback or {}).get("prompt", ""), "category": "difficult_word", "evidence": payload.word, "correction": "Practise this word in the original context.", "character_start": None, "character_end": None, "context": payload.context})
    db.add(event)
    upsert_vocabulary_record(db, current_user.id, payload.word, "speaking", payload.context, str(session.id))
    db.commit()
    db.refresh(event)
    return SpeakingMistakeRead(id=event.id, session_id=event.practice_session_id, part=event.event_metadata.get("part"), prompt=event.event_metadata.get("prompt", ""), category="difficult_word", evidence=payload.word, correction="Practise this word in the original context.", occurred_at=event.occurred_at.isoformat())


@router.get("/history/{session_id}/recording")
def speaking_recording(session_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> FileResponse:
    session = db.scalar(select(PracticeSession).where(PracticeSession.id == session_id, PracticeSession.user_id == current_user.id, PracticeSession.skill == "speaking"))
    if not session or not session.feedback or not session.feedback.get("recording_path"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recording not found")
    path = resolve_recording(str(session.feedback["recording_path"]), current_user.id)
    if not path:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recording not found")
    return FileResponse(path, media_type="application/octet-stream", filename=path.name)
