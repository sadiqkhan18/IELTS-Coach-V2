"""Protected, deterministic Phoneme Academy learning endpoints."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.learning_activity_event import LearningActivityEvent
from app.models.user import User
from app.schemas.phoneme_academy import PhonemeLesson, PhonemeProgress, PhonemeProgressUpdate, PhonemeQuizResponse, PhonemeQuizSubmission, PhonemeSummary
from app.services.phoneme_academy import curriculum, get_lesson
from app.services.security import get_current_user

router = APIRouter(prefix="/phoneme-academy", tags=["phoneme-academy"])


def _progress_from_event(event: LearningActivityEvent | None, lesson_id: str) -> PhonemeProgress:
    metadata = (event.event_metadata or {}) if event else {}
    return PhonemeProgress(
        lesson_id=lesson_id, status=metadata.get("status", "not_started"),
        answered_question_count=int(metadata.get("answered_question_count", 0)),
        correct_answer_count=int(metadata.get("correct_answer_count", 0)),
        attempt_count=int(metadata.get("attempt_count", 0)),
        latest_accuracy=metadata.get("latest_accuracy"),
        last_practiced_at=event.occurred_at if event else None,
        curriculum_version=str(metadata.get("curriculum_version", "phase05-british-44-v1")),
    )


def _latest_progress(db: Session, user_id: int, lesson_id: str) -> LearningActivityEvent | None:
    return db.scalar(select(LearningActivityEvent).where(
        LearningActivityEvent.user_id == user_id,
        LearningActivityEvent.event_type == "phoneme_lesson_progress",
        LearningActivityEvent.activity_id == lesson_id,
    ).order_by(LearningActivityEvent.occurred_at.desc()))


@router.get("/curriculum", response_model=list[PhonemeSummary])
def list_curriculum(_: User = Depends(get_current_user)) -> list[PhonemeSummary]:
    return [PhonemeSummary.model_validate(item) for item in curriculum()]


@router.get("/lessons/{lesson_id}", response_model=PhonemeLesson)
def read_lesson(lesson_id: str, _: User = Depends(get_current_user)) -> PhonemeLesson:
    lesson = get_lesson(lesson_id)
    if lesson is None:
        raise HTTPException(status_code=404, detail="Phoneme lesson not found")
    return PhonemeLesson.model_validate(lesson)


@router.get("/progress", response_model=list[PhonemeProgress])
def list_progress(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> list[PhonemeProgress]:
    return [_progress_from_event(_latest_progress(db, current_user.id, lesson["id"]), lesson["id"]) for lesson in curriculum()]


@router.put("/lessons/{lesson_id}/progress", response_model=PhonemeProgress)
def update_progress(lesson_id: str, payload: PhonemeProgressUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> PhonemeProgress:
    lesson = get_lesson(lesson_id)
    if lesson is None:
        raise HTTPException(status_code=404, detail="Phoneme lesson not found")
    current = _latest_progress(db, current_user.id, lesson_id)
    previous = (current.event_metadata or {}) if current else {}
    metadata = {**previous, "status": payload.status, "answered_question_count": payload.answered_question_count, "curriculum_version": lesson["curriculum_version"], "source": "phoneme_academy"}
    if current:
        current.event_metadata = metadata
        current.occurred_at = datetime.now(timezone.utc)
    else:
        db.add(LearningActivityEvent(user_id=current_user.id, event_type="phoneme_lesson_progress", skill="speaking", activity_id=lesson_id, event_metadata=metadata))
    db.commit()
    return _progress_from_event(_latest_progress(db, current_user.id, lesson_id), lesson_id)


@router.post("/lessons/{lesson_id}/quiz", response_model=PhonemeQuizResponse)
def grade_quiz(lesson_id: str, payload: PhonemeQuizSubmission, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> PhonemeQuizResponse:
    lesson = get_lesson(lesson_id)
    if lesson is None:
        raise HTTPException(status_code=404, detail="Phoneme lesson not found")
    prior = db.scalar(select(LearningActivityEvent).where(
        LearningActivityEvent.user_id == current_user.id,
        LearningActivityEvent.event_type == "phoneme_quiz_completed",
        LearningActivityEvent.activity_id == lesson_id,
    ).order_by(LearningActivityEvent.occurred_at.desc()))
    if prior and (prior.event_metadata or {}).get("attempt_id") == payload.attempt_id:
        return PhonemeQuizResponse.model_validate((prior.event_metadata or {}).get("response"))
    results = []
    for question in lesson["quiz"]:
        selected = payload.answers.get(question["id"])
        results.append({"question_id": question["id"], "selected_answer": selected, "correct_answer": question["answer"], "correct": selected == question["answer"], "explanation": question["explanation"]})
    correct = sum(1 for result in results if result["correct"])
    unanswered = sum(1 for result in results if not result["selected_answer"])
    response_data = {"lesson_id": lesson_id, "attempt_id": payload.attempt_id, "total_questions": len(results), "correct_answers": correct, "incorrect_answers": len(results) - correct - unanswered, "unanswered_questions": unanswered, "accuracy_percent": round(correct / len(results) * 100, 1), "results": results, "progress": {"lesson_id": lesson_id, "status": "completed" if correct == len(results) else "in_progress", "answered_question_count": len(results) - unanswered, "correct_answer_count": correct, "attempt_count": 1, "latest_accuracy": round(correct / len(results) * 100, 1), "curriculum_version": lesson["curriculum_version"]}}
    current = _latest_progress(db, current_user.id, lesson_id)
    old = (current.event_metadata or {}) if current else {}
    response_data["progress"]["attempt_count"] = int(old.get("attempt_count", 0)) + 1
    if current:
        current.event_metadata = {**old, **{key: value for key, value in response_data["progress"].items() if key != "last_practiced_at"}, "source": "phoneme_academy"}
        current.occurred_at = datetime.now(timezone.utc)
    else:
        db.add(LearningActivityEvent(user_id=current_user.id, event_type="phoneme_lesson_progress", skill="speaking", activity_id=lesson_id, event_metadata={**response_data["progress"], "source": "phoneme_academy"}))
    quiz_event = LearningActivityEvent(user_id=current_user.id, event_type="phoneme_quiz_completed", skill="speaking", activity_id=lesson_id, event_metadata={"attempt_id": payload.attempt_id, "response": response_data, "source": "phoneme_academy"})
    db.add(quiz_event)
    db.commit()
    response_data["progress"] = _progress_from_event(_latest_progress(db, current_user.id, lesson_id), lesson_id).model_dump(mode="json")
    return PhonemeQuizResponse.model_validate(response_data)
