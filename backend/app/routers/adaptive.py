"""Adaptive learning plan endpoints."""

from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session, load_only

from app.database.session import get_db
from app.models.learning_activity_event import LearningActivityEvent
from app.models.practice_session import PracticeSession
from app.models.user import User
from app.schemas.adaptive import AdaptivePlanResponse
from app.services.adaptive_service import build_adaptive_plan
from app.services.security import get_current_user

router = APIRouter(tags=["adaptive-learning"])


@router.get("/plan", response_model=AdaptivePlanResponse)
def adaptive_plan(
    exam_date: date | None = Query(default=None),
    daily_minutes: int = Query(default=30, ge=15, le=240),
    include_ai: bool = Query(default=False),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AdaptivePlanResponse:
    sessions = list(db.scalars(
        select(PracticeSession)
        .options(load_only(PracticeSession.skill, PracticeSession.score, PracticeSession.feedback))
        .where(PracticeSession.user_id == current_user.id)
    ).all())
    events = db.execute(select(LearningActivityEvent.skill).where(LearningActivityEvent.user_id == current_user.id)).all()
    event_counts: dict[str, int] = {}
    for (skill,) in events:
        if skill:
            event_counts[skill] = event_counts.get(skill, 0) + 1
    grammar_rows = db.scalars(select(LearningActivityEvent).where(LearningActivityEvent.user_id == current_user.id, LearningActivityEvent.skill.in_(["writing", "speaking"]), LearningActivityEvent.event_type.in_(["writing_mistake", "speaking_mistake"])).order_by(LearningActivityEvent.occurred_at.desc()).limit(30)).all()
    grammar_context = [str((item.event_metadata or {}).get("evidence") or (item.event_metadata or {}).get("student_answer") or "stored grammar evidence") for item in grammar_rows if "grammar" in str((item.event_metadata or {}).get("category", "")).casefold() or "grammar" in str((item.event_metadata or {}).get("error_category", "")).casefold() or (item.event_metadata or {}).get("grammar") is True]
    return build_adaptive_plan(sessions, current_user.target_band, exam_date, daily_minutes, include_ai, event_counts, grammar_context)
