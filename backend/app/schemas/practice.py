"""Practice session schemas."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

SkillName = Literal["speaking", "writing", "reading", "listening"]


class FeedbackCriterion(BaseModel):
    name: str
    score: float | None = None
    comment: str = ""


class FeedbackRead(BaseModel):
    overall_band: float | None = None
    summary: str = ""
    criteria: list[FeedbackCriterion] = Field(default_factory=list)
    strengths: list[str] = Field(default_factory=list)
    improvements: list[str] = Field(default_factory=list)
    grammar_notes: list[str] = Field(default_factory=list)
    vocabulary_notes: list[str] = Field(default_factory=list)
    evaluator_source: str = "unknown"
    rag_sources: list[dict[str, object]] = Field(default_factory=list)
    assessment_status: Literal["estimated", "feedback_only"] | None = None
    uncertainty: str | None = None
    score_unavailable_reason: str | None = None
    # Read-aloud attempts keep their evidence in the existing JSON feedback
    # column so History and result reopening do not require a schema migration.
    read_aloud: dict[str, object] | None = None
    # Speaking examiner evidence is persisted in the same feedback document.
    # Expose it on reopened result pages instead of silently dropping it during
    # PracticeSessionRead validation.
    speech_analysis: dict[str, object] | None = None
    details: dict[str, object] | None = None
    recording_url: str | None = None
    part: int | None = None
    prompt: str | None = None
    assessment_id: str | None = None
    assessment_type: str | None = None
    scoring_method: str | None = None
    score_available_at: str | None = None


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
    assessment_id: str | None = None
    assessment_type: str | None = None
    criterion_scores: dict[str, float | None] = Field(default_factory=dict)
    evidence_summary: list[str] = Field(default_factory=list)
    scoring_method: str | None = None
    score_available_at: datetime | None = None
    result_route: str | None = None

    @model_validator(mode="before")
    @classmethod
    def expose_score_record(cls, value):
        feedback = value.get("feedback") if isinstance(value, dict) else getattr(value, "feedback", None)
        feedback = feedback if isinstance(feedback, dict) else {}
        if isinstance(value, dict):
            data = dict(value)
        else:
            data = {field: getattr(value, field) for field in ("id", "skill", "score", "duration_seconds", "response_text", "feedback", "completed_at")}
        criteria = feedback.get("criteria") or []
        data.setdefault("assessment_id", feedback.get("assessment_id") or (f"{data.get('skill')}-session-{data.get('id')}" if data.get("id") is not None else None))
        data.setdefault("assessment_type", feedback.get("assessment_type") or feedback.get("task_type") or feedback.get("mode") or f"{data.get('skill', 'practice')}_practice")
        data.setdefault("criterion_scores", {str(item.get("name")): item.get("score") for item in criteria if isinstance(item, dict) and item.get("name")})
        data.setdefault("evidence_summary", feedback.get("evidence_summary") or feedback.get("strengths") or [])
        data.setdefault("scoring_method", feedback.get("scoring_method") or feedback.get("evaluator_source"))
        data.setdefault("score_available_at", feedback.get("score_available_at") or (data.get("completed_at") if data.get("score") is not None else None))
        data.setdefault("result_route", f"/practice/results/{data.get('id')}" if data.get("id") is not None else None)
        return data


class PracticeActivityRead(BaseModel):
    id: str
    skill: SkillName | Literal["grammar"]
    title: str
    type: str
    difficulty: str
    duration_minutes: int
    prompt: str
    instructions: list[str]
