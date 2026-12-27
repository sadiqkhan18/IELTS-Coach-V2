"""Diagnostic assessment contracts."""

from datetime import datetime

from pydantic import BaseModel, Field


class DiagnosticQuestion(BaseModel):
    id: str
    skill: str
    prompt: str
    options: list[str]


class DiagnosticSubmission(BaseModel):
    answers: dict[str, str] = Field(default_factory=dict)


class DiagnosticSkillResult(BaseModel):
    skill: str
    correct_answers: int
    total_questions: int
    estimated_band: float


class DiagnosticResult(BaseModel):
    assessment_id: int | None = None
    overall_band: float
    skill_results: list[DiagnosticSkillResult]
    next_focus: list[str]


class PreferencesRead(BaseModel):
    current_level: str | None
    english_variant: str
    preferred_study_minutes: int
    timezone: str
    cloud_ai_consent: bool = False
    cloud_ai_consent_at: datetime | None = None


class PreferencesUpdate(BaseModel):
    current_level: str | None = Field(default=None, min_length=2, max_length=30)
    english_variant: str = Field(default="british", pattern="^(british|american)$")
    preferred_study_minutes: int = Field(default=30, ge=10, le=240)
    timezone: str = Field(default="UTC", min_length=1, max_length=80)
    cloud_ai_consent: bool | None = None
