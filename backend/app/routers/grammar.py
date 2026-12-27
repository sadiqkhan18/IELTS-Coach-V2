"""Authenticated Grammar Practice with deterministic answer checking."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.grammar import GrammarPracticeSession
from app.models.learning_activity_event import LearningActivityEvent
from app.models.user import User
from app.schemas.grammar import GrammarQuestionRead, GrammarSessionHistoryRead, GrammarSessionRead, GrammarSessionStart, GrammarSubmit, GrammarSubmitRead, GrammarTopicRead, GrammarQuestionResult
from app.services.grammar_bank import DIFFICULTIES, GRAMMAR_QUESTIONS, QUESTION_BY_ID, TOPICS, get_questions, grade_question
from app.services.security import get_current_user

router = APIRouter(prefix="/grammar", tags=["grammar"])


def _public_question(question: dict) -> GrammarQuestionRead:
    return GrammarQuestionRead.model_validate({key: question[key] for key in ("id", "topic", "difficulty", "question_type", "prompt", "options")})


def _read(session: GrammarPracticeSession) -> GrammarSessionRead:
    questions = [_public_question(QUESTION_BY_ID[item]) for item in session.question_ids if item in QUESTION_BY_ID]
    return GrammarSessionRead(id=session.id, topic=session.topic, difficulty=session.difficulty, questions=questions, total_questions=session.total_questions, correct_count=session.correct_count, score_percent=session.score_percent, duration_seconds=session.duration_seconds, status=session.status, created_at=session.created_at, completed_at=session.completed_at)


@router.get("/topics", response_model=list[GrammarTopicRead])
def grammar_topics() -> list[GrammarTopicRead]:
    return [GrammarTopicRead(topic=topic, question_count=sum(item["topic"] == topic for item in GRAMMAR_QUESTIONS), difficulties=list(DIFFICULTIES)) for topic in TOPICS]


@router.post("/sessions", response_model=GrammarSessionRead, status_code=status.HTTP_201_CREATED)
def start_session(payload: GrammarSessionStart, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> GrammarSessionRead:
    if payload.topic not in TOPICS:
        raise HTTPException(status_code=422, detail="Choose a topic from the Grammar Practice catalogue")
    questions = get_questions(payload.topic, payload.difficulty, payload.question_limit)
    if not questions:
        raise HTTPException(status_code=404, detail="No grammar questions are available for that selection")
    session = GrammarPracticeSession(user_id=current_user.id, topic=payload.topic, difficulty=payload.difficulty, question_ids=[item["id"] for item in questions], total_questions=len(questions), answers={}, results=[], status="started")
    db.add(session); db.commit(); db.refresh(session)
    db.add(LearningActivityEvent(user_id=current_user.id, event_type="session_started", skill="grammar", activity_id=f"grammar:{payload.topic}:{payload.difficulty}", duration_seconds=0, event_metadata={"source": "grammar_practice", "topic": payload.topic, "difficulty": payload.difficulty}))
    db.commit()
    return _read(session)


@router.get("/sessions", response_model=list[GrammarSessionHistoryRead])
def list_sessions(limit: int = Query(default=20, ge=1, le=50), db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> list[GrammarSessionHistoryRead]:
    rows = db.scalars(select(GrammarPracticeSession).where(GrammarPracticeSession.user_id == current_user.id).order_by(desc(GrammarPracticeSession.created_at)).limit(limit)).all()
    return [GrammarSessionHistoryRead.model_validate(row, from_attributes=True) for row in rows]


@router.get("/sessions/{session_id}", response_model=GrammarSessionRead)
def read_session(session_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> GrammarSessionRead:
    session = db.scalar(select(GrammarPracticeSession).where(GrammarPracticeSession.id == session_id, GrammarPracticeSession.user_id == current_user.id))
    if session is None: raise HTTPException(status_code=404, detail="Grammar session not found")
    return _read(session)


@router.post("/sessions/{session_id}/submit", response_model=GrammarSubmitRead)
def submit_session(session_id: int, payload: GrammarSubmit, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> GrammarSubmitRead:
    session = db.scalar(select(GrammarPracticeSession).where(GrammarPracticeSession.id == session_id, GrammarPracticeSession.user_id == current_user.id))
    if session is None: raise HTTPException(status_code=404, detail="Grammar session not found")
    if session.status == "completed": raise HTTPException(status_code=409, detail="This Grammar Practice session has already been submitted")
    results: list[dict] = []
    incorrect: list[str] = []
    for question_id in session.question_ids:
        question = QUESTION_BY_ID[question_id]
        student_answer = str(payload.answers.get(question_id, "")).strip()
        correct = grade_question(question, student_answer)
        if not correct: incorrect.append(question_id)
        results.append({"question_id": question_id, "student_answer": student_answer, "correct": correct, "correct_answer": question["answer"], "grammar_rule": question["rule"], "explanation": question["explanation"], "explanation_urdu": question["explanation_urdu"], "correct_sentence": question["correct_sentence"], "question_type": question["question_type"]})
    correct_count = sum(item["correct"] for item in results)
    now = datetime.now(timezone.utc)
    session.answers = {key: str(value)[:2_000] for key, value in payload.answers.items() if key in session.question_ids}
    session.results = results; session.correct_count = correct_count; session.score_percent = round(correct_count / max(session.total_questions, 1) * 100, 1); session.duration_seconds = payload.duration_seconds; session.status = "completed"; session.completed_at = now
    db.add(LearningActivityEvent(user_id=current_user.id, event_type="session_completed", skill="grammar", activity_id=f"grammar:{session.topic}:{session.difficulty}", duration_seconds=payload.duration_seconds, score=session.score_percent, event_metadata={"source": "grammar_practice", "topic": session.topic, "difficulty": session.difficulty, "correct_count": correct_count, "total_questions": session.total_questions}))
    for item in results:
        if not item["correct"]:
            question = QUESTION_BY_ID[item["question_id"]]
            db.add(LearningActivityEvent(user_id=current_user.id, event_type="grammar_mistake", skill="grammar", activity_id=item["question_id"], duration_seconds=0, event_metadata={"source": "grammar_practice", "category": question["topic"], "question_type": question["question_type"], "student_answer": item["student_answer"], "correct_answer": item["correct_answer"], "evidence": question["prompt"], "correction": question["correct_sentence"], "explanation": question["explanation"], "source_session_id": session.id}))
    db.commit(); db.refresh(session)
    return GrammarSubmitRead(session=_read(session), results=[GrammarQuestionResult.model_validate(item) for item in results], incorrect_question_ids=incorrect)


@router.post("/sessions/{session_id}/retry", response_model=GrammarSessionRead, status_code=status.HTTP_201_CREATED)
def retry_incorrect(session_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> GrammarSessionRead:
    previous = db.scalar(select(GrammarPracticeSession).where(GrammarPracticeSession.id == session_id, GrammarPracticeSession.user_id == current_user.id))
    if previous is None: raise HTTPException(status_code=404, detail="Grammar session not found")
    incorrect = [item["question_id"] for item in (previous.results or []) if not item.get("correct")]
    if not incorrect: raise HTTPException(status_code=422, detail="There are no incorrect answers to retry")
    session = GrammarPracticeSession(user_id=current_user.id, topic=previous.topic, difficulty=previous.difficulty, question_ids=incorrect, total_questions=len(incorrect), answers={}, results=[], status="started")
    db.add(session); db.commit(); db.refresh(session)
    return _read(session)
