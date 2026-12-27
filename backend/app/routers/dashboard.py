"""Student dashboard summary endpoint."""

from collections import defaultdict
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.practice_session import PracticeSession
from app.models.learning_activity_event import LearningActivityEvent
from app.models.user import User
from app.schemas.dashboard import DashboardSummary, SkillProgress
from app.services.security import get_current_user
from app.schemas.intelligence import DashboardOverview
from app.services.dashboard_intelligence import build_dashboard_overview

router = APIRouter(tags=["dashboard"])
SKILLS = ("speaking", "writing", "reading", "listening")


@router.get("/overview", response_model=DashboardOverview)
def get_dashboard_overview(
    window: str = Query(default="week", pattern="^(today|week|30d|all)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DashboardOverview:
    """Return one bounded, deterministic dashboard read model.

    This endpoint intentionally contains no LLM or model initialization. The
    adaptive service is called with its default rule-based path only.
    """

    return build_dashboard_overview(db, current_user, window)


def _event_metrics(events: list[object]) -> dict[str, tuple[int, int]]:
    metrics = {skill: [0, 0] for skill in SKILLS}
    for event in events:
        if isinstance(event, tuple):
            skill, duration_seconds, _occurred_at = event
        else:
            skill = getattr(event, "skill", None)
            duration_seconds = getattr(event, "duration_seconds", None)
        if skill not in metrics:
            continue
        metrics[skill][0] += 1
        metrics[skill][1] += max(duration_seconds or 0, 0)
    return {skill: (values[0], values[1]) for skill, values in metrics.items()}


@router.get("/summary", response_model=DashboardSummary)
def get_dashboard_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DashboardSummary:
    sessions = db.execute(
        select(PracticeSession.skill, PracticeSession.score).where(PracticeSession.user_id == current_user.id)
    ).all()
    events = db.execute(
        select(LearningActivityEvent.skill, LearningActivityEvent.duration_seconds, LearningActivityEvent.occurred_at)
        .where(LearningActivityEvent.user_id == current_user.id)
        .order_by(LearningActivityEvent.occurred_at.desc())
    ).all()
    event_metrics = _event_metrics(events)
    scores = [session.score for session in sessions if session.score is not None]
    by_skill: dict[str, list[float]] = defaultdict(list)
    counts: dict[str, int] = defaultdict(int)
    for session in sessions:
        counts[session.skill] += 1
        if session.score is not None:
            by_skill[session.skill].append(session.score)

    skill_progress = [
        SkillProgress(
            skill=skill,
            sessions=counts[skill],
            average_score=round(sum(by_skill[skill]) / len(by_skill[skill]), 1) if by_skill[skill] else None,
            activity_events=event_metrics[skill][0],
            active_time_seconds=event_metrics[skill][1],
        )
        for skill in SKILLS
    ]
    today = datetime.now(timezone.utc).date()
    active_dates = {
        occurred_at.astimezone(timezone.utc).date()
        for _skill, _duration, occurred_at in events
        if occurred_at is not None
    }
    recent_start = today - timedelta(days=6)
    active_days_last_7 = len({day for day in active_dates if day >= recent_start})
    current_streak_days = 0
    cursor = today
    while cursor in active_dates:
        current_streak_days += 1
        cursor -= timedelta(days=1)
    return DashboardSummary(
        user_name=current_user.full_name,
        target_band=current_user.target_band,
        total_sessions=len(sessions),
        average_score=round(sum(scores) / len(scores), 1) if scores else None,
        skill_progress=skill_progress,
        active_time_seconds=sum(max(duration_seconds or 0, 0) for _skill, duration_seconds, _occurred_at in events),
        active_days_last_7=active_days_last_7,
        current_streak_days=current_streak_days,
        total_activity_events=len(events),
    )
