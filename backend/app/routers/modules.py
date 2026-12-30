"""Phase 8 speaking and listening module endpoints."""

from pathlib import Path
import re
from tempfile import NamedTemporaryFile
from typing import Any
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy import desc, select
from sqlalchemy.orm import Session
from starlette.background import BackgroundTask

from app.ai.rag_service import get_rag_service
from app.database.session import get_db
from app.models.practice_session import PracticeSession
from app.models.learning_activity_event import LearningActivityEvent
from app.models.user import User
from app.schemas.modules import (
    ListeningAnswerResult,
    ListeningAnswerSubmission,
    ListeningGradeResponse,
    ListeningModuleRead,
    ListeningMockGradeResponse,
    ListeningMockRead,
    ListeningAdvancedAnswerResult,
    ListeningAdvancedAnswerSubmission,
    ListeningAdvancedGradeResponse,
    ListeningAdvancedSection,
    ListeningAdvancedTestRead,
    ListeningAdvancedQuestion,
    ListeningHistoryRead,
    ListeningMistakeRead,
    ListeningSectionPerformance,
    ListeningTestSummary,
    ListeningTypePerformance,
    SpeakingPart,
)
from app.services.module_catalog import LISTENING_MOCK_DURATION_MINUTES, LISTENING_MOCK_ID, LISTENING_MODULES, LISTENING_PRACTICE_MODULES, SPEAKING_PARTS, estimated_listening_band, listening_band_from_raw, get_listening_module
from app.services.listening_catalog import LISTENING_TESTS, get_listening_section, get_listening_test
from app.services.security import get_current_user
from app.speech.stt_service import SpeechServiceError
from app.speech.tts_service import PiperTTSService

router = APIRouter(tags=["modules"])
piper_service = PiperTTSService()


def _audio_available() -> bool:
    current_status = piper_service.status()
    return bool(current_status["configured"] and current_status["executable_available"])


def _book_sources(query: str) -> list[dict[str, object]]:
    try:
        _, sources = get_rag_service().build_context(query, limit=3, filters={"skill": "listening"})
        return sources
    except Exception:
        return []


@router.get("/speaking", response_model=list[SpeakingPart])
def speaking_parts(_: User = Depends(get_current_user)) -> list[SpeakingPart]:
    return [SpeakingPart.model_validate(part) for part in SPEAKING_PARTS]


@router.get("/listening", response_model=list[ListeningModuleRead])
def listening_modules(_: User = Depends(get_current_user)) -> list[ListeningModuleRead]:
    return [
        ListeningModuleRead(
            id=module["id"],
            title=module["title"],
            accent=module["accent"],
            duration_minutes=module["duration_minutes"],
            audio_available=_audio_available(),
            questions=module["questions"],
        )
        for module in LISTENING_PRACTICE_MODULES
    ]


@router.get("/listening/mock", response_model=ListeningMockRead)
def listening_mock(_: User = Depends(get_current_user)) -> ListeningMockRead:
    sections = [
        ListeningModuleRead(
            id=module["id"], title=module["title"], accent=module["accent"],
            duration_minutes=module["duration_minutes"], audio_available=_audio_available(), questions=module["questions"],
        )
        for module in LISTENING_MODULES
    ]
    return ListeningMockRead(
        id=LISTENING_MOCK_ID, title="Listening pilot mock", duration_minutes=LISTENING_MOCK_DURATION_MINUTES,
        total_questions=sum(len(section.questions) for section in sections), sections=sections,
    )


def _advanced_summary(test: dict[str, Any], db: Session, user: User) -> ListeningTestSummary:
    events = db.scalars(
        select(LearningActivityEvent).where(
            LearningActivityEvent.user_id == user.id,
            LearningActivityEvent.skill == "listening",
            LearningActivityEvent.event_type == "session_completed",
        )
    ).all() if db is not None else []
    attempts = [event for event in events if (event.event_metadata or {}).get("test_id") == test["id"]]
    last_score = attempts[0].score if attempts else None
    return ListeningTestSummary(
        id=test["id"], title=test["title"], difficulty=test["difficulty"],
        duration_minutes=test["duration_minutes"], total_questions=test["total_questions"],
        section_count=len(test["sections"]), completed_attempts=len(attempts), last_score=last_score,
        availability=test["availability"], audio_available=test["audio_available"], audio_note=test["audio_note"],
    )


@router.get("/listening/tests", response_model=list[ListeningTestSummary])
def listening_test_catalog(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> list[ListeningTestSummary]:
    return [_advanced_summary(test, db, current_user) for test in LISTENING_TESTS]


@router.get("/listening/tests/{test_id}", response_model=ListeningAdvancedTestRead)
def read_listening_test(test_id: str, _: User = Depends(get_current_user)) -> ListeningAdvancedTestRead:
    test = get_listening_test(test_id)
    if test is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listening test not found")
    return ListeningAdvancedTestRead(
        id=test["id"], title=test["title"], difficulty=test["difficulty"], duration_minutes=test["duration_minutes"],
        total_questions=test["total_questions"], availability=test["availability"], audio_available=test["audio_available"],
        audio_note=test["audio_note"],
        sections=[ListeningAdvancedSection(
            id=section["id"], section_number=section["section_number"], title=section["title"],
            speaker_context=section["speaker_context"], question_count=len(section["questions"]),
            audio_available=section["audio_available"], audio_source=section["audio_source"],
            audio_license=section["audio_license"], questions=[ListeningAdvancedQuestion(**question) for question in section["questions"]],
        ) for section in test["sections"]],
    )


@router.get("/listening/tests/{test_id}/sections/{section_id}/playback-text")
def advanced_listening_playback_text(test_id: str, section_id: str, _: User = Depends(get_current_user)) -> dict[str, str | bool]:
    section = get_listening_section(test_id, section_id)
    if section is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listening section not found")
    return {
        "text": section["script"],
        "synthetic_voice": True,
        "security_note": "Browser speech playback requires script delivery and is not strong exam-content protection.",
    }


def _normalise_listening_answer(value: str) -> str:
    value = value.strip().casefold().replace("–", "-").replace("—", "-")
    value = re.sub(r"(?<=\d),(?=\d)", "", value)
    value = value.replace("£", "").replace("$", "").replace("€", "")
    value = re.sub(r"\s+", " ", value)
    return value.strip(" .,:;!?()[]{}")


def _grade_advanced_question(question: dict[str, Any], selected: str | list[str] | None) -> bool:
    if selected is None or selected == "":
        return False
    expected = question["answer"]
    if isinstance(expected, list):
        provided = selected if isinstance(selected, list) else [selected]
        return sorted(_normalise_listening_answer(str(item)) for item in provided) == sorted(_normalise_listening_answer(str(item)) for item in expected)
    provided = selected[0] if isinstance(selected, list) and selected else selected
    normalised = _normalise_listening_answer(str(provided))
    accepted = [expected, *question.get("accepted_answers", [])]
    if question.get("word_limit") is not None and len(normalised.split()) > question["word_limit"]:
        return False
    return any(normalised == _normalise_listening_answer(str(answer)) for answer in accepted)


def _advanced_grade_response_from_session(session: PracticeSession) -> ListeningAdvancedGradeResponse | None:
    cached = (session.feedback or {}).get("advanced_grade") if session.feedback else None
    if not cached:
        return None
    return ListeningAdvancedGradeResponse.model_validate(cached)


@router.post("/listening/tests/{test_id}/grade", response_model=ListeningAdvancedGradeResponse)
def grade_advanced_listening(
    test_id: str,
    payload: ListeningAdvancedAnswerSubmission,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ListeningAdvancedGradeResponse:
    test = get_listening_test(test_id)
    if test is None or payload.test_id != test_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listening test not found")
    if payload.mode != "mock":
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Complete tests must be graded in mock mode")
    if payload.duration_seconds > test["duration_minutes"] * 60:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Listening test time limit exceeded")
    if payload.attempt_id and db is not None and hasattr(db, "scalars"):
        candidates = db.scalars(select(PracticeSession).where(PracticeSession.user_id == current_user.id, PracticeSession.skill == "listening")).all()
        existing = next((candidate for candidate in candidates if (candidate.feedback or {}).get("attempt_id") == payload.attempt_id), None)
        if existing:
            cached = _advanced_grade_response_from_session(existing)
            if cached:
                return cached

    results: list[ListeningAdvancedAnswerResult] = []
    section_performance: list[ListeningSectionPerformance] = []
    type_totals: dict[str, list[int]] = {}
    for section in test["sections"]:
        section_results = []
        for question in section["questions"]:
            selected = payload.answers.get(question["id"])
            correct = _grade_advanced_question(question, selected)
            section_results.append(correct)
            totals = type_totals.setdefault(question["question_type"], [0, 0])
            totals[1] += 1
            totals[0] += int(correct)
            results.append(ListeningAdvancedAnswerResult(
                question_id=question["id"], section_id=section["id"], question_type=question["question_type"],
                correct=correct, selected_answer=selected, correct_answer=", ".join(question["answer"]) if isinstance(question["answer"], list) else str(question["answer"]),
                explanation=question["explanation"], transcript_evidence=question["evidence"], audio_timestamps=None,
            ))
        correct_count = sum(section_results)
        section_performance.append(ListeningSectionPerformance(
            section_id=section["id"], section_number=section["section_number"], correct_answers=correct_count,
            total_questions=len(section_results), percentage=round(correct_count / len(section_results) * 100, 1),
        ))
    correct = sum(result.correct for result in results)
    unanswered = sum(result.selected_answer is None or result.selected_answer == "" or result.selected_answer == [] for result in results)
    percentage = round(correct / len(results) * 100, 1)
    rag_sources = _book_sources("listening prediction attention shifts distractors and evidence review")
    grade = ListeningAdvancedGradeResponse(
        test_id=test_id, test_title=test["title"], mode="mock", correct_answers=correct, total_questions=len(results),
        incorrect_answers=len(results) - correct - unanswered, unanswered_questions=unanswered, percentage=percentage,
        # The conversion table is valid only for the complete 40-question
        # assessment. Partial submissions retain raw accuracy without a band.
        estimated_band=listening_band_from_raw(correct) if len(results) == 40 else None, duration_seconds=payload.duration_seconds,
        section_performance=section_performance,
        question_type_performance=[ListeningTypePerformance(question_type=kind, correct_answers=values[0], total_questions=values[1], percentage=round(values[0] / values[1] * 100, 1)) for kind, values in type_totals.items()],
        results=results, transcript_by_section={section["id"]: section["script"] for section in test["sections"]},
        assessment_status="estimated" if len(results) == 40 else "practice_accuracy", audio_evidence_available=False,
        raw_score=correct, accuracy_percentage=percentage,
        rag_sources=rag_sources,
    )
    if db is not None:
        session = PracticeSession(
            user_id=current_user.id, skill="listening", score=grade.estimated_band, duration_seconds=payload.duration_seconds,
            response_text="; ".join(f"{key}: {value}" for key, value in payload.answers.items()) or None,
            feedback={"overall_band": grade.estimated_band, "assessment_status": grade.assessment_status, "evaluator_source": "listening_deterministic_answer_key", "attempt_id": payload.attempt_id, "rag_sources": rag_sources, "advanced_grade": grade.model_dump(mode="json"), "assessment_id": test_id, "assessment_type": "listening_mock", "scoring_method": "listening_answer_key" if grade.estimated_band is not None else "listening_accuracy_only", "score_available_at": datetime.now(timezone.utc).isoformat() if grade.estimated_band is not None else None},
        )
        db.add(session)
        db.flush()
        grade.session_id = session.id
        session.feedback["advanced_grade"] = grade.model_dump(mode="json")
        db.add(LearningActivityEvent(
            user_id=current_user.id, event_type="session_completed", skill="listening", activity_id=test_id,
            practice_session_id=session.id, duration_seconds=payload.duration_seconds, score=grade.estimated_band,
            event_metadata={"source": "listening_deterministic_answer_key", "test_id": test_id, "correct_answers": correct, "question_count": len(results), "attempt_id": payload.attempt_id},
        ))
        for result in results:
            if not result.correct:
                db.add(LearningActivityEvent(
                    user_id=current_user.id, event_type="listening_mistake", skill="listening", activity_id=result.question_id,
                    practice_session_id=session.id, event_metadata={"test_id": test_id, "section_id": result.section_id, "question_id": result.question_id, "question_type": result.question_type, "student_answer": result.selected_answer, "correct_answer": result.correct_answer, "explanation": result.explanation, "transcript_evidence": result.transcript_evidence, "audio_timestamps": None},
                ))
        db.commit()
        db.refresh(session)
    return grade


@router.get("/listening/history", response_model=list[ListeningHistoryRead])
def listening_history(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> list[ListeningHistoryRead]:
    sessions = db.scalars(select(PracticeSession).where(PracticeSession.user_id == current_user.id, PracticeSession.skill == "listening").order_by(desc(PracticeSession.completed_at)).limit(20)).all()
    history = []
    for session in sessions:
        metadata = session.feedback or {}
        test_id = metadata.get("advanced_grade", {}).get("test_id") or metadata.get("mock_id") or metadata.get("module_id") or "listening-practice"
        test = get_listening_test(test_id)
        history.append(ListeningHistoryRead(session_id=session.id, test_id=test_id, test_title=test["title"] if test else "Listening practice", score=session.score, duration_seconds=session.duration_seconds, completed_at=session.completed_at.isoformat(), correct_answers=metadata.get("advanced_grade", {}).get("correct_answers", metadata.get("correct_answers", 0)), total_questions=metadata.get("advanced_grade", {}).get("total_questions", metadata.get("total_questions", 0))))
    return history


@router.get("/listening/mistakes", response_model=list[ListeningMistakeRead])
def listening_mistakes(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> list[ListeningMistakeRead]:
    events = db.scalars(select(LearningActivityEvent).where(LearningActivityEvent.user_id == current_user.id, LearningActivityEvent.skill == "listening", LearningActivityEvent.event_type == "listening_mistake").order_by(desc(LearningActivityEvent.occurred_at)).limit(50)).all()
    return [ListeningMistakeRead(id=event.id, session_id=event.practice_session_id, test_id=event.event_metadata["test_id"], section_id=event.event_metadata["section_id"], question_id=event.event_metadata["question_id"], question_type=event.event_metadata["question_type"], student_answer=event.event_metadata.get("student_answer"), correct_answer=event.event_metadata["correct_answer"], explanation=event.event_metadata["explanation"], transcript_evidence=event.event_metadata["transcript_evidence"], audio_timestamps=event.event_metadata.get("audio_timestamps"), occurred_at=event.occurred_at.isoformat()) for event in events]


@router.get("/listening/{module_id}", response_model=ListeningModuleRead)
def read_listening_module(module_id: str, _: User = Depends(get_current_user)) -> ListeningModuleRead:
    module = get_listening_module(module_id)
    if module is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listening module not found")
    return ListeningModuleRead(
        id=module["id"],
        title=module["title"],
        accent=module["accent"],
        duration_minutes=module["duration_minutes"],
        audio_available=_audio_available(),
        questions=module["questions"],
    )


@router.get("/listening/{module_id}/playback-text")
def listening_playback_text(module_id: str, _: User = Depends(get_current_user)) -> dict[str, str]:
    module = get_listening_module(module_id)
    if module is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listening module not found")
    return {"text": module["script"]}


@router.post("/listening/{module_id}/audio")
def listening_audio(module_id: str, _: User = Depends(get_current_user)) -> FileResponse:
    """Generate local listening audio through configured Piper."""

    module = get_listening_module(module_id)
    if module is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listening module not found")
    temporary_file = NamedTemporaryFile(prefix="ielts-coach-listening-", suffix=".wav", delete=False)
    temporary_path = Path(temporary_file.name)
    temporary_file.close()
    try:
        piper_service.synthesize(module["script"], temporary_path)
    except SpeechServiceError as exc:
        if temporary_path.exists():
            temporary_path.unlink()
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    return FileResponse(
        temporary_path,
        media_type="audio/wav",
        filename=f"{module_id}.wav",
        background=BackgroundTask(lambda: temporary_path.unlink(missing_ok=True)),
    )


@router.post("/listening/mock/grade", response_model=ListeningMockGradeResponse)
def grade_listening_mock_route(
    payload: ListeningAnswerSubmission,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ListeningMockGradeResponse:
    return grade_listening_mock(payload, db, current_user)


@router.post("/listening/{module_id}/grade", response_model=ListeningGradeResponse)
def grade_listening(
    module_id: str,
    payload: ListeningAnswerSubmission,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ListeningGradeResponse:
    module = get_listening_module(module_id)
    if module is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Listening module not found")
    results: list[ListeningAnswerResult] = []
    for question in module["questions"]:
        selected = payload.answers.get(question["id"])
        results.append(
            ListeningAnswerResult(
                question_id=question["id"],
                correct=selected == question["answer"],
                selected_answer=selected,
                correct_answer=question["answer"],
                explanation=question["explanation"],
            )
        )
    correct = sum(1 for result in results if result.correct)
    total = len(results)
    percentage = round(correct / total * 100, 1) if total else 0.0
    is_short_practice = module_id in {item["id"] for item in LISTENING_PRACTICE_MODULES}
    estimated_band = None if is_short_practice else estimated_listening_band(percentage)
    rag_sources = _book_sources("listening practice questions, prediction and answer evidence")
    session_id: int | None = None
    if db is not None and current_user is not None:
        session = PracticeSession(
            user_id=current_user.id,
            skill="listening",
            score=estimated_band,
            duration_seconds=module["duration_minutes"] * 60,
            response_text="; ".join(f"{key}: {value}" for key, value in payload.answers.items()) or None,
            feedback={
                "overall_band": estimated_band,
                "summary": f"You answered {correct} of {total} listening questions correctly.",
                "criteria": [{"name": "Listening accuracy", "score": percentage, "comment": "Score based on correct answers in this local module."}],
                "strengths": ["You completed a listening practice module."],
                "improvements": ["Review the explanations and repeat the exercise with a different accent or topic."] if correct < total else [],
                "grammar_notes": [],
                "vocabulary_notes": [],
                "evaluator_source": "listening_module_grader",
                "rag_sources": rag_sources,
                "assessment_status": "feedback_only" if is_short_practice else "estimated",
                "uncertainty": "Short practice accuracy is shown without an IELTS band; complete the 40-question mock for the documented raw-score conversion." if is_short_practice else "",
                "module_id": module_id,
            },
        )
        db.add(session)
        db.commit()
        db.refresh(session)
        session_id = session.id
    return ListeningGradeResponse(
        module_id=module_id,
        session_id=session_id,
        correct_answers=correct,
        total_questions=total,
        percentage=percentage,
        estimated_band=estimated_band,
        results=results,
        mode=payload.mode,
        rag_sources=rag_sources,
    )


def grade_listening_mock(
    payload: ListeningAnswerSubmission,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ListeningMockGradeResponse:
    if payload.mode != "mock":
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Listening mock grading requires mock mode")
    if payload.duration_seconds > LISTENING_MOCK_DURATION_MINUTES * 60:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Listening mock time limit exceeded")
    results: list[ListeningAnswerResult] = []
    for module in LISTENING_MODULES:
        for question in module["questions"]:
            selected = payload.answers.get(question["id"])
            results.append(ListeningAnswerResult(
                question_id=question["id"], correct=selected == question["answer"],
                selected_answer=selected, correct_answer=question["answer"], explanation=question["explanation"],
            ))
    correct = sum(1 for result in results if result.correct)
    unanswered = sum(1 for result in results if result.selected_answer is None)
    percentage = round(correct / len(results) * 100, 1) if results else 0.0
    # The legacy pilot has fewer than 40 questions, so it is useful practice
    # evidence but cannot be converted to a complete Listening band.
    estimated_band = estimated_listening_band(percentage) if len(results) == 40 else None
    rag_sources = _book_sources("listening mock strategy, distractors and transcript evidence")
    session = PracticeSession(
        user_id=current_user.id, skill="listening", score=estimated_band,
        duration_seconds=payload.duration_seconds,
        response_text="; ".join(f"{key}: {value}" for key, value in payload.answers.items()) or None,
        feedback={
            "overall_band": estimated_band,
            "summary": f"You answered {correct} of {len(results)} listening questions correctly in the pilot mock.",
            "criteria": [{"name": "Listening accuracy", "score": estimated_band, "comment": "Deterministic grading across the two local pilot sections."}],
            "strengths": ["You completed the timed listening pilot."],
            "improvements": ["Review each explanation and repeat the weaker section."] if correct < len(results) else ["Maintain this accuracy under timed conditions."],
            "grammar_notes": [], "vocabulary_notes": [], "evaluator_source": "listening_answer_key",
            "assessment_status": "estimated" if estimated_band is not None else "feedback_only",
            "uncertainty": "This is a local pilot result without a band because it is shorter than the complete 40-question Listening assessment." if estimated_band is None else "This is a local pilot estimate, not an official IELTS listening conversion.",
            "rag_sources": rag_sources,
            "assessment_id": LISTENING_MOCK_ID,
            "assessment_type": "listening_mock",
            "scoring_method": "listening_answer_key" if estimated_band is not None else "listening_accuracy_only",
            "score_available_at": datetime.now(timezone.utc).isoformat() if estimated_band is not None else None,
        },
    )
    db.add(session)
    db.flush()
    db.add(LearningActivityEvent(
        user_id=current_user.id, event_type="session_completed", skill="listening", activity_id=LISTENING_MOCK_ID,
        practice_session_id=session.id, duration_seconds=payload.duration_seconds, score=estimated_band,
        event_metadata={"source": "listening_answer_key", "mock_id": LISTENING_MOCK_ID, "correct_answers": correct, "section_count": len(LISTENING_MODULES)},
    ))
    db.commit()
    db.refresh(session)
    return ListeningMockGradeResponse(
        mock_id=LISTENING_MOCK_ID, session_id=session.id, mode="mock", correct_answers=correct,
        total_questions=len(results), percentage=percentage, estimated_band=estimated_band,
        incorrect_answers=len(results) - correct - unanswered,
        unanswered_questions=unanswered,
        transcript_by_section={module["id"]: module["script"] for module in LISTENING_MODULES},
        results=results,
        rag_sources=rag_sources,
    )
