"""Practice session history endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.practice_session import PracticeSession
from app.models.learning_activity_event import LearningActivityEvent
from app.models.user import User
from app.schemas.practice import PracticeActivityRead, PracticeSessionCreate, PracticeSessionRead
from app.services.practice_catalog import ACTIVITIES, get_activity
from app.services.evaluator_service import evaluate_response
from app.services.security import get_current_user

router = APIRouter(tags=["practice"])


@router.get("/activities", response_model=list[PracticeActivityRead])
def list_activities(skill: str | None = Query(default=None)) -> list[PracticeActivityRead]:
    """Return the curated Phase 3 practice catalog."""

    activities = ACTIVITIES if skill is None else tuple(activity for activity in ACTIVITIES if activity["skill"] == skill)
    return [PracticeActivityRead.model_validate(activity) for activity in activities]


@router.get("/activities/{activity_id}", response_model=PracticeActivityRead)
def read_activity(activity_id: str) -> PracticeActivityRead:
    activity = get_activity(activity_id)
    if activity is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Practice activity not found")
    return PracticeActivityRead.model_validate(activity)


@router.post("/sessions", response_model=PracticeSessionRead, status_code=201)
def create_practice_session(
    payload: PracticeSessionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PracticeSession:
    values = payload.model_dump()
    response_text = values.pop("response_text")
    activity_id = values.pop("activity_id")
    feedback = evaluate_response(payload.skill, response_text) if response_text and response_text.strip() else None
    if feedback is not None and values["score"] is None:
        values["score"] = feedback.overall_band
    session = PracticeSession(
        user_id=current_user.id,
        response_text=response_text.strip() if response_text else None,
        feedback=feedback.as_dict() if feedback else None,
        **values,
    )
    db.add(session)
    db.flush()
    db.add(
        LearningActivityEvent(
            user_id=current_user.id,
            event_type="session_completed",
            skill=session.skill,
            activity_id=activity_id,
            practice_session_id=session.id,
            duration_seconds=session.duration_seconds,
            score=session.score,
            event_metadata={"source": "practice_session"},
        )
    )
    db.commit()
    db.refresh(session)
    return PracticeSessionRead.model_validate(session)


@router.get("/sessions", response_model=list[PracticeSessionRead])
def list_practice_sessions(
    limit: int = Query(default=10, ge=1, le=50),
    skill: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[PracticeSession]:
    statement = (
        select(PracticeSession)
        .where(PracticeSession.user_id == current_user.id)
        .order_by(desc(PracticeSession.completed_at))
        .limit(limit)
    )
    if skill in {"speaking", "writing", "reading", "listening"}:
        statement = statement.where(PracticeSession.skill == skill)
    return [PracticeSessionRead.model_validate(session) for session in db.scalars(statement).all()]


@router.get("/sessions/{session_id}", response_model=PracticeSessionRead)
def read_practice_session(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PracticeSession:
    session = db.scalar(
        select(PracticeSession).where(
            PracticeSession.id == session_id,
            PracticeSession.user_id == current_user.id,
        )
    )
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Practice session not found")
    return PracticeSessionRead.model_validate(session)
