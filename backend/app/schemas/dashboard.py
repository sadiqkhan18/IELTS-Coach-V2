"""Dashboard summary schemas."""

from pydantic import BaseModel

from app.schemas.practice import SkillName


class SkillProgress(BaseModel):
    skill: SkillName
    sessions: int
    average_score: float | None
    activity_events: int = 0
    active_time_seconds: int = 0


class DashboardSummary(BaseModel):
    user_name: str
    target_band: float
    total_sessions: int
    average_score: float | None
    skill_progress: list[SkillProgress]
    active_time_seconds: int
    active_days_last_7: int
    current_streak_days: int
    total_activity_events: int
