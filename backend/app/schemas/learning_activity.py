"""Contracts for learning activity telemetry."""

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.practice import SkillName

LearningEventType = Literal[
    "session_started",
    "session_heartbeat",
    "session_completed",
    "diagnostic_completed",
    "page_view",
]


class LearningActivityEventCreate(BaseModel):
    event_type: LearningEventType
    skill: SkillName | None = None
    activity_id: str | None = Field(default=None, max_length=80)
    practice_session_id: int | None = Field(default=None, ge=1)
    duration_seconds: int = Field(default=0, ge=0, le=86_400)
    score: float | None = Field(default=None, ge=0, le=9)
    event_metadata: dict[str, Any] | None = Field(default=None, alias="metadata")


class LearningActivityEventRead(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: int
    event_type: LearningEventType
    skill: SkillName | None
    activity_id: str | None
    practice_session_id: int | None
    duration_seconds: int
    score: float | None
    event_metadata: dict[str, Any] | None = Field(validation_alias="event_metadata", serialization_alias="metadata")
    occurred_at: datetime
