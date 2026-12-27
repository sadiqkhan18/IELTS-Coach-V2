"""Protected learning activity tracking endpoints."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import select

from app.database.session import get_db
from app.models.learning_activity_event import LearningActivityEvent
from app.models.practice_session import PracticeSession
from app.models.user import User
from app.schemas.learning_activity import LearningActivityEventCreate, LearningActivityEventRead
from app.services.security import get_current_user

router = APIRouter(prefix="/tracking", tags=["tracking"])


@router.post("/events", response_model=LearningActivityEventRead, status_code=201)
def record_learning_event(
    payload: LearningActivityEventCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> LearningActivityEvent:
    if payload.practice_session_id is not None:
        session = db.scalar(
            select(PracticeSession).where(
                PracticeSession.id == payload.practice_session_id,
                PracticeSession.user_id == current_user.id,
            )
        )
        if session is None:
            from fastapi import HTTPException, status

            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Practice session not found")
    event = LearningActivityEvent(
        user_id=current_user.id,
        event_type=payload.event_type,
        skill=payload.skill,
        activity_id=payload.activity_id,
        practice_session_id=payload.practice_session_id,
        duration_seconds=payload.duration_seconds,
        score=payload.score,
        event_metadata=payload.event_metadata,
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return event
