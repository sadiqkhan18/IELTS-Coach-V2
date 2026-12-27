"""Practice session schemas."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

SkillName = Literal["speaking", "writing", "reading", "listening"]


class FeedbackCriterion(BaseModel):
    name: str
    score: float | None
    comment: str


class FeedbackRead(BaseModel):
    overall_band: float | None
    summary: str
    criteria: list[FeedbackCriterion]
    strengths: list[str]
    improvements: list[str]
    grammar_notes: list[str]
    vocabulary_notes: list[str]
    evaluator_source: str
    rag_sources: list[dict[str, object]] = Field(default_factory=list)
    assessment_status: Literal["estimated", "feedback_only"] | None = None
    uncertainty: str | None = None


class PracticeSessionCreate(BaseModel):
    skill: SkillName
    activity_id: str | None = Field(default=None, max_length=80)
    score: float | None = Field(default=None, ge=0, le=9)
    duration_seconds: int = Field(default=0, ge=0, le=86_400)
    response_text: str | None = Field(default=None, max_length=20_000)


class PracticeSessionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    skill: SkillName
    score: float | None
    duration_seconds: int
    response_text: str | None
    feedback: FeedbackRead | None
    completed_at: datetime


class PracticeActivityRead(BaseModel):
    id: str
    skill: SkillName | Literal["grammar"]
    title: str
    type: str
    difficulty: str
    duration_minutes: int
    prompt: str
    instructions: list[str]
