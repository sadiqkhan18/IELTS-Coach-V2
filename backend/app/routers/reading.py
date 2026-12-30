"""Protected Reading and read-aloud practice endpoints."""

from pathlib import Path
from hashlib import sha256
from datetime import datetime, timezone
import re

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.rag_service import get_rag_service
from app.database.session import get_db
from app.models.learning_activity_event import LearningActivityEvent
from app.models.practice_session import PracticeSession
from app.models.user import User
from app.schemas.practice import PracticeSessionRead
from app.schemas.reading import (
    ReadingAnswerSubmission,
    ReadingGradeResponse,
    ReadingPassageRead,
    ReadingReadAloudResponse,
    ReadingMistakeRead,
    ReadingWordRetryResponse,
    ReadingTestGradeResponse,
    ReadingTestRead,
)
from app.schemas.speech import SpeechAnalysisResponse
from app.services.reading_catalog import ACADEMIC_MOCK_PASSAGES, GENERAL_TRAINING_MOCK_PASSAGES, READING_PASSAGES, estimated_reading_band, reading_band_from_raw, get_reading_passage
from app.services.reading_service import grade_reading
from app.services.security import get_current_user
from app.services.cloud_consent import has_cloud_ai_consent
from app.services.cloud_quota import CloudQuotaExceeded, estimated_wav_seconds, reserve_if_cloud_enabled
from app.speech.audio_service import AudioInputError, save_audio_upload
from app.services.alignment_jobs import AlignmentJobBusy, alignment_jobs
from app.speech.recording_storage import persist_recording, resolve_recording
from app.speech.pronunciation_service import analyze_speaking
from app.speech.stt_service import SpeechServiceError, WhisperSTTService
from app.speech.alignment_service import normalize_words

router = APIRouter(prefix="/reading", tags=["reading"])
stt_service = WhisperSTTService()
READING_TEST_ID = "academic-reading-practice-v1"
GENERAL_READING_TEST_ID = "general-training-reading-practice-v1"
READING_TEST_DURATION_SECONDS = 60 * 60
MAX_WORD_RETRY_BYTES = 4 * 1024 * 1024


def _book_sources(query: str) -> list[dict[str, object]]:
    try:
        _, sources = get_rag_service().build_context(query, limit=3, filters={"skill": "reading"})
        return sources
    except Exception:
        return []


def _public_passage(passage: dict) -> ReadingPassageRead:
    content_version = f"sha256:{sha256(str(passage['passage']).encode('utf-8')).hexdigest()[:16]}"
    return ReadingPassageRead.model_validate({key: value for key, value in passage.items() if key not in {"questions", "category", "track", "source", "license"}} | {
        "track": passage.get("track", "academic"),
        "category": passage.get("category", passage["topic"]),
        "source": passage.get("source", "IELTS-Coach original practice content"),
        "license": passage.get("license", "Original project-owned practice text"),
        "content_version": content_version,
        "questions": [
            {key: question[key] for key in ("id", "question_type", "prompt", "options", "word_limit")}
            for question in passage["questions"]
        ]
    })


@router.get("/passages", response_model=list[ReadingPassageRead])
def list_reading_passages(
    topic: str | None = Query(default=None, min_length=1, max_length=80),
    difficulty: str | None = Query(default=None, min_length=1, max_length=20),
    _: User = Depends(get_current_user),
    track: str | None = None,
) -> list[ReadingPassageRead]:
    topic_filter = topic.casefold() if topic else None
    difficulty_filter = difficulty.casefold() if difficulty else None
    track_filter = track.casefold() if track else None
    return [
        _public_passage(passage)
        for passage in READING_PASSAGES
        if (topic_filter is None or passage["topic"].casefold() == topic_filter)
        and (difficulty_filter is None or passage["difficulty"].casefold() == difficulty_filter)
        and (track_filter is None or passage.get("track", "academic").casefold() == track_filter)
    ]


@router.get("/passages/{passage_id}", response_model=ReadingPassageRead)
def read_reading_passage(passage_id: str, _: User = Depends(get_current_user)) -> ReadingPassageRead:
    passage = get_reading_passage(passage_id)
    if passage is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reading passage not found")
    return _public_passage(passage)


def _reading_test(track: str, mode: str) -> ReadingTestRead:
    passages = ACADEMIC_MOCK_PASSAGES if track == "academic" else GENERAL_TRAINING_MOCK_PASSAGES
    return ReadingTestRead(
        id=READING_TEST_ID if track == "academic" else GENERAL_READING_TEST_ID,
        title=f"{'Academic' if track == 'academic' else 'General Training'} Reading {'practice' if mode == 'practice' else 'mock'} test",
        track=track,
        duration_minutes=60,
        total_questions=sum(len(passage["questions"]) for passage in passages),
        hints_available=mode == "practice",
        passages=[_public_passage(passage) for passage in passages],
    )


@router.get("/tests/academic", response_model=ReadingTestRead)
def read_academic_reading_test(
    mode: str = Query(default="practice", pattern="^(practice|mock)$"),
    _: User = Depends(get_current_user),
) -> ReadingTestRead:
    return _reading_test("academic", mode)


@router.get("/tests/general-training", response_model=ReadingTestRead)
def read_general_training_reading_test(
    mode: str = Query(default="practice", pattern="^(practice|mock)$"),
    _: User = Depends(get_current_user),
) -> ReadingTestRead:
    return _reading_test("general_training", mode)


def _persist_comprehension_mistakes(db: Session, user_id: int, passage_id: str, session_id: int | None, results: list[object]) -> None:
    for result in results:
        if getattr(result, "correct", False):
            continue
        db.add(LearningActivityEvent(
            user_id=user_id,
            event_type="reading_mistake",
            skill="reading",
            activity_id=passage_id,
            practice_session_id=session_id,
            event_metadata={
                "passage_id": passage_id,
                "question_id": getattr(result, "question_id", None),
                "student_answer": getattr(result, "selected_answer", None),
                "expected_answer": getattr(result, "correct_answer", None),
                "explanation": getattr(result, "explanation", ""),
                "evidence": getattr(result, "evidence", ""),
                "evidence_start": getattr(result, "evidence_start", None),
                "evidence_end": getattr(result, "evidence_end", None),
                "recorded_at": datetime.now(timezone.utc).isoformat(),
            },
        ))


def _persist_alignment_mistakes(db: Session, user_id: int, passage_id: str, session_id: int | None, words: list[dict[str, object]]) -> None:
    for word in words:
        category = str(word.get("classification") or "")
        if category in {"matched", "unattempted", ""}:
            continue
        db.add(LearningActivityEvent(
            user_id=user_id,
            event_type="reading_mistake",
            skill="reading",
            activity_id=passage_id,
            practice_session_id=session_id,
            event_metadata={
                "passage_id": passage_id,
                "reference_word": word.get("reference"),
                "recognized_word": word.get("actual"),
                "reference_index": word.get("reference_index"),
                "actual_index": word.get("actual_index"),
                "error_category": category,
                "timing": {"start": word.get("actual_start"), "end": word.get("actual_end")} if word.get("timestamp_available") else None,
                "uncertainty": word.get("uncertainty"),
                "recording_reference": session_id,
                "evidence": word.get("actual") or word.get("reference") or "Unrecognized passage word",
                "correction": word.get("reference") or "Review the original passage",
                "recording_url": f"/reading/read-aloud/{session_id}/recording" if session_id else None,
                "recorded_at": datetime.now(timezone.utc).isoformat(),
            },
        ))


def _grade_reading_test(payload: ReadingAnswerSubmission, db: Session, current_user: User, track: str) -> ReadingTestGradeResponse:
    passages = ACADEMIC_MOCK_PASSAGES if track == "academic" else GENERAL_TRAINING_MOCK_PASSAGES
    if payload.mode == "mock" and payload.duration_seconds > READING_TEST_DURATION_SECONDS:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Mock Reading time limit exceeded")
    combined_results = []
    for passage in passages:
        results, _, _ = grade_reading(passage, payload.answers)
        combined_results.extend(results)
    correct = sum(1 for result in combined_results if result.correct)
    percentage = round(correct / len(combined_results) * 100, 1) if combined_results else 0.0
    estimated_band = reading_band_from_raw(correct, track) if payload.answers else None
    test_id = READING_TEST_ID if track == "academic" else GENERAL_READING_TEST_ID
    rag_sources = _book_sources(f"{track} reading evidence, paraphrase, structure and answer checking")
    score_available_at = datetime.now(timezone.utc).isoformat() if estimated_band is not None else None
    session = PracticeSession(
        user_id=current_user.id, skill="reading", score=estimated_band, duration_seconds=payload.duration_seconds,
        response_text="; ".join(f"{key}: {value}" for key, value in payload.answers.items()) or None,
        feedback={"overall_band": estimated_band, "summary": f"You answered {correct} of {len(combined_results)} Reading questions correctly. This is a practice estimate.", "criteria": [{"name": f"{track.replace('_', ' ').title()} Reading accuracy", "score": estimated_band, "comment": "Deterministic answer-key grading for the reviewed Reading mock."}], "strengths": ["You completed the Reading test."], "improvements": ["Review the evidence for each incorrect answer and repeat the weakest question type."] if correct < len(combined_results) else ["Keep practising under the time limit."], "grammar_notes": [], "vocabulary_notes": [], "evaluator_source": "reading_answer_key", "assessment_status": "estimated", "uncertainty": "This is a practice estimate, not an official IELTS result.", "rag_sources": rag_sources, "reading_attempt": {"test_id": test_id, "track": track, "mode": payload.mode, "percentage": percentage}, "assessment_id": test_id, "assessment_type": f"reading_{payload.mode}", "scoring_method": "reading_answer_key", "score_available_at": score_available_at},
    )
    db.add(session)
    db.flush()
    db.add(LearningActivityEvent(user_id=current_user.id, event_type="session_completed", skill="reading", activity_id=test_id, practice_session_id=session.id, duration_seconds=payload.duration_seconds, score=estimated_band, event_metadata={"source": "reading_answer_key", "test_id": test_id, "track": track, "mode": payload.mode, "correct_answers": correct}))
    _persist_comprehension_mistakes(db, current_user.id, test_id, session.id, combined_results)
    db.commit()
    db.refresh(session)
    return ReadingTestGradeResponse(test_id=test_id, track=track, session_id=session.id, mode=payload.mode, correct_answers=correct, total_questions=len(combined_results), percentage=percentage, estimated_band=estimated_band, raw_score=correct, accuracy_percentage=percentage, results=combined_results, rag_sources=rag_sources)


@router.post("/tests/academic/grade", response_model=ReadingTestGradeResponse)
def grade_academic_reading_test(
    payload: ReadingAnswerSubmission,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReadingTestGradeResponse:
    return _grade_reading_test(payload, db, current_user, "academic")


@router.post("/tests/general-training/grade", response_model=ReadingTestGradeResponse)
def grade_general_training_reading_test(
    payload: ReadingAnswerSubmission,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReadingTestGradeResponse:
    return _grade_reading_test(payload, db, current_user, "general_training")



@router.post("/passages/{passage_id}/grade", response_model=ReadingGradeResponse)
def grade_reading_passage(
    passage_id: str,
    payload: ReadingAnswerSubmission,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReadingGradeResponse:
    passage = get_reading_passage(passage_id)
    if passage is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reading passage not found")
    results, correct, percentage = grade_reading(passage, payload.answers)
    estimated_band = estimated_reading_band(percentage)
    rag_sources = _book_sources("reading evidence paraphrase and answer checking")
    score_available_at = datetime.now(timezone.utc).isoformat() if estimated_band is not None else None
    feedback = {
        "overall_band": estimated_band,
        "summary": f"You answered {correct} of {len(results)} Reading questions correctly. This is a practice estimate.",
        "criteria": [{"name": "Reading accuracy", "score": estimated_band, "comment": "Deterministic answer-key grading for this reviewed local passage."}],
        "strengths": ["You completed a Reading practice set."],
        "improvements": ["Review the evidence for each incorrect answer and repeat the question type."] if correct < len(results) else ["Keep practising under a time limit to protect this accuracy."],
        "grammar_notes": [],
        "vocabulary_notes": [],
        "evaluator_source": "reading_answer_key",
        "rag_sources": rag_sources,
        "assessment_status": "estimated",
        "uncertainty": "The band is an estimate from a short local practice set, not an official IELTS conversion.",
        "reading_attempt": {"passage_id": passage_id, "mode": payload.mode, "percentage": percentage, "results": [result.model_dump() for result in results]},
        "assessment_id": f"reading-{passage_id}",
        "assessment_type": f"reading_{payload.mode}",
        "scoring_method": "reading_answer_key",
        "score_available_at": score_available_at,
    }
    session = PracticeSession(
        user_id=current_user.id,
        skill="reading",
        score=estimated_band,
        duration_seconds=payload.duration_seconds,
        response_text="; ".join(f"{key}: {value}" for key, value in payload.answers.items()) or None,
        feedback=feedback,
    )
    db.add(session)
    db.flush()
    db.add(LearningActivityEvent(
        user_id=current_user.id,
        event_type="session_completed",
        skill="reading",
        activity_id=f"reading-{passage_id}",
        practice_session_id=session.id,
        duration_seconds=payload.duration_seconds,
        score=estimated_band,
        event_metadata={"source": "reading_answer_key", "passage_id": passage_id, "mode": payload.mode, "correct_answers": correct},
    ))
    _persist_comprehension_mistakes(db, current_user.id, passage_id, session.id, results)
    db.commit()
    db.refresh(session)
    return ReadingGradeResponse(
        passage_id=passage_id,
        session_id=session.id,
        mode=payload.mode,
        correct_answers=correct,
        total_questions=len(results),
        percentage=percentage,
        estimated_band=estimated_band,
        raw_score=correct,
        accuracy_percentage=percentage,
        results=results,
        rag_sources=rag_sources,
    )


@router.post("/passages/{passage_id}/read-aloud", response_model=ReadingReadAloudResponse)
async def analyze_read_aloud(
    passage_id: str,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReadingReadAloudResponse:
    passage = get_reading_passage(passage_id)
    if passage is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reading passage not found")
    temporary_path: Path | None = None
    try:
        temporary_path = await save_audio_upload(file)
        cloud_consent = has_cloud_ai_consent(db, current_user.id)
        try:
            reserve_if_cloud_enabled(db, current_user.id, cloud_consent, estimated_wav_seconds(temporary_path))
        except CloudQuotaExceeded as exc:
            raise HTTPException(status_code=429, detail=str(exc), headers={"Retry-After": str(exc.retry_after_seconds)}) from exc
        transcription = await stt_service.transcribe_async(temporary_path, "en", cloud_consent)
        analysis = SpeechAnalysisResponse.model_validate(analyze_speaking(
            reference_text=passage["passage"],
            transcript_text=str(transcription.get("text", "")),
            word_timings=transcription.get("words", []),
            duration_seconds=transcription.get("duration_seconds"),
        ))
        analysis.transcription_provider = str(transcription.get("provider", "faster_whisper"))
        recording_path = persist_recording(temporary_path, current_user.id)
        feedback = {
            "overall_band": None,
            "summary": "Read-aloud feedback is available; no IELTS band is assigned by this transcript/timing prototype.",
            "criteria": [{"name": "Read-aloud alignment", "score": None, "comment": "Review the transcript and timing indicators; phoneme-level claims are unavailable."}],
            "strengths": analysis.strengths,
            "improvements": analysis.improvements,
            "grammar_notes": [],
            "vocabulary_notes": [],
            "evaluator_source": "read_aloud_transcript_timing_proxy",
            "assessment_status": "feedback_only",
            "uncertainty": analysis.pronunciation.get("message", "Speech evidence is model- and recording-dependent."),
            "recording_path": recording_path,
            "read_aloud": {
                "version": 1,
                "passage_id": passage_id,
                "passage": passage["passage"],
                "transcript": analysis.transcript,
                "words": [word.model_dump() for word in analysis.words],
                "alignment_score": analysis.alignment_score,
                "pace_wpm": analysis.pace_wpm,
                "pause_count": analysis.pause_count,
                "duration_seconds": analysis.duration_seconds,
                "pronunciation": analysis.pronunciation,
                "transcription_provider": analysis.transcription_provider,
                "assessment_status": "feedback_only",
                "limitation": "Word alignment and timing are persisted for review. Pronunciation correctness remains NOT_ENOUGH_EVIDENCE.",
            },
        }
        session = PracticeSession(
            user_id=current_user.id,
            skill="reading",
            score=None,
            duration_seconds=round(float(analysis.duration_seconds or 0)),
            response_text=analysis.transcript,
            feedback=feedback,
        )
        db.add(session)
        db.flush()
        db.add(LearningActivityEvent(
            user_id=current_user.id,
            event_type="session_completed",
            skill="reading",
            activity_id=f"read-aloud-{passage_id}",
            practice_session_id=session.id,
            duration_seconds=round(float(analysis.duration_seconds or 0)),
            score=None,
            event_metadata={"source": "read_aloud_transcript_timing_proxy", "passage_id": passage_id, "assessment_status": "feedback_only", "alignment_only": False, "phoneme_correctness_available": False},
        ))
        _persist_alignment_mistakes(db, current_user.id, passage_id, session.id, [word.model_dump() for word in analysis.words])
        db.commit()
        db.refresh(session)
        return ReadingReadAloudResponse(
            passage_id=passage_id,
            session_id=session.id,
            assessment_status="feedback_only",
            limitation="Transcript and timing feedback is available immediately. Pronunciation status: NOT_ENOUGH_EVIDENCE. Confidence, IPA and phoneme evidence are unavailable. Optional MFA alignment is processed separately and supplies boundaries only; it does not provide pronunciation correctness scores or official IELTS results.",
            analysis=analysis,
            forced_alignment=None,
            alignment_job_id=_submit_alignment_job(current_user.id, "reading", recording_path, passage["passage"]),
            recording_url=f"/reading/read-aloud/{session.id}/recording",
        )
    except AudioInputError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except SpeechServiceError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    finally:
        if temporary_path and temporary_path.exists():
            temporary_path.unlink()


def _submit_alignment_job(user_id: int, skill: str, recording_path: str, reference_text: str) -> str | None:
    try:
        recording_file = resolve_recording(recording_path, user_id)
        if recording_file is None:
            return None
        return alignment_jobs.submit(user_id, skill, recording_file, reference_text)
    except AlignmentJobBusy:
        return None


@router.get("/read-aloud/{session_id}/recording")
def read_aloud_recording(session_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> FileResponse:
    session = db.scalar(select(PracticeSession).where(PracticeSession.id == session_id, PracticeSession.user_id == current_user.id, PracticeSession.skill == "reading"))
    if not session or not session.feedback or not session.feedback.get("recording_path"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Read-aloud recording not found")
    path = resolve_recording(str(session.feedback["recording_path"]), current_user.id)
    if not path:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Read-aloud recording not found")
    return FileResponse(path, media_type="application/octet-stream", filename=path.name)


@router.post("/word-retry", response_model=ReadingWordRetryResponse)
async def retry_reading_word(
    passage_id: str = Form(..., min_length=1, max_length=120),
    expected_word: str = Form(..., min_length=1, max_length=120),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReadingWordRetryResponse:
    if get_reading_passage(passage_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reading passage not found")
    temporary_path: Path | None = None
    try:
        temporary_path = await save_audio_upload(file)
        if temporary_path.stat().st_size > MAX_WORD_RETRY_BYTES:
            raise AudioInputError("Word practice recordings must be 4 MB or smaller")
        cloud_consent = has_cloud_ai_consent(db, current_user.id)
        try:
            reserve_if_cloud_enabled(db, current_user.id, cloud_consent, estimated_wav_seconds(temporary_path))
        except CloudQuotaExceeded as exc:
            raise HTTPException(status_code=429, detail=str(exc), headers={"Retry-After": str(exc.retry_after_seconds)}) from exc
        transcription = await stt_service.transcribe_async(temporary_path, "en", cloud_consent)
        recognized_words = normalize_words(str(transcription.get("text", "")))
        recognized_word = recognized_words[0] if recognized_words else None
        expected = normalize_words(expected_word)[0] if normalize_words(expected_word) else expected_word.casefold()
        timing_items = transcription.get("words") if isinstance(transcription.get("words"), list) else []
        timing_item = timing_items[0] if timing_items and isinstance(timing_items[0], dict) else None
        timing = {"start": float(timing_item["start"]), "end": float(timing_item["end"])} if timing_item and isinstance(timing_item.get("start"), (int, float)) and isinstance(timing_item.get("end"), (int, float)) else None
        matched = recognized_word == expected
        provider = str(transcription.get("provider", "unavailable"))
        evidence_source = provider if provider in {"groq_whisper", "faster_whisper"} else "unavailable"
        db.add(LearningActivityEvent(
            user_id=current_user.id,
            event_type="reading_word_retry",
            skill="reading",
            activity_id=passage_id,
            event_metadata={"passage_id": passage_id, "expected_word": expected_word, "recognized_word": recognized_word, "matched": matched, "timing": timing, "provider": provider, "recorded_at": datetime.now(timezone.utc).isoformat()},
        ))
        db.commit()
        return ReadingWordRetryResponse(
            passage_id=passage_id,
            expected_word=expected_word,
            recognized_word=recognized_word,
            matched=matched,
            transcription_provider=provider,
            timing_available=timing is not None,
            timing=timing,
            evidence_source=evidence_source,
            limitation="This compares the recognized word token with the expected token. It does not verify pronunciation correctness or improvement acoustically.",
        )
    except AudioInputError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except SpeechServiceError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    finally:
        if temporary_path and temporary_path.exists():
            temporary_path.unlink()


@router.get("/mistakes", response_model=list[ReadingMistakeRead])
def reading_mistakes(
    limit: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ReadingMistakeRead]:
    events = db.scalars(
        select(LearningActivityEvent)
        .where(LearningActivityEvent.user_id == current_user.id, LearningActivityEvent.skill == "reading", LearningActivityEvent.event_type.in_(["reading_mistake", "reading_word_retry"]))
        .order_by(LearningActivityEvent.occurred_at.desc())
        .limit(limit)
    ).all()
    output: list[ReadingMistakeRead] = []
    for event in events:
        metadata = event.event_metadata or {}
        output.append(ReadingMistakeRead(
            id=event.id,
            event_type=event.event_type,
            passage_id=str(metadata.get("passage_id") or event.activity_id or ""),
            question_id=str(metadata["question_id"]) if metadata.get("question_id") is not None else None,
            reference_word=str(metadata["reference_word"]) if metadata.get("reference_word") is not None else None,
            recognized_word=str(metadata["recognized_word"]) if metadata.get("recognized_word") is not None else None,
            category=str(metadata.get("error_category") or ("matched" if metadata.get("matched") else "retry")),
            evidence=metadata,
            occurred_at=event.occurred_at.isoformat(),
        ))
    return output
