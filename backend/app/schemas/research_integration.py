"""Typed, conservative contracts for the Phase 06 website integration."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class SupportEvidence(BaseModel):
    source: Literal["learning_activity_event", "practice_session", "score_availability"]
    statement: str
    occurred_at: datetime | None = None


class ActivitySupportReport(BaseModel):
    report_id: str
    status: Literal["ON_TRACK", "SUPPORT_NEEDED", "INSUFFICIENT_EVIDENCE"]
    # `cutoff_at` is retained as the UTC canonical value for compatibility.
    cutoff_at: datetime
    cutoff_at_utc: datetime
    cutoff_at_local: datetime
    cutoff_timezone: str
    generated_at: datetime
    immutable_cutoff: bool = True
    eligible_event_count: int = Field(ge=0)
    eligible_session_count: int = Field(ge=0)
    eligible_scores_count: int = Field(ge=0)
    scored_session_count: int = Field(ge=0)
    scores_missing_availability_count: int = Field(ge=0)
    scores_available_after_cutoff_count: int = Field(ge=0)
    activity_only: bool = False
    active_days_last_14: int = Field(ge=0)
    last_activity_at: datetime | None = None
    concerns: list[str] = Field(default_factory=list)
    evidence: list[SupportEvidence] = Field(default_factory=list)
    explanation: str
    score_availability_explanation: str
    recommended_actions: list[str] = Field(default_factory=list)
    score_policy: str
    research_only: bool = False


class PronunciationPracticeEntry(BaseModel):
    id: str
    symbol: str
    ipa: str
    instruction: str
    practice_words: list[str] = Field(default_factory=list)
    practice_sentence: str
    contrasting_sounds: list[str] = Field(default_factory=list)
    reference_audio_note: str
    content_status: str


class PronunciationEvidenceResponse(BaseModel):
    assessment_status: Literal["NOT_ENOUGH_EVIDENCE"]
    native_score: None = None
    score_range: None = None
    weakest_phonemes: list[str] = Field(default_factory=list)
    general_practice: list[PronunciationPracticeEntry] = Field(default_factory=list)
    explanation: str
    next_steps: list[str] = Field(default_factory=list)
    research_only: bool = True
    production_activation: bool = False
    benchmark: dict[str, object] = Field(default_factory=dict)


class WritingResearchSummary(BaseModel):
    task_type: Literal["task2"] = "task2"
    selected_model: str
    eligible_examples: int
    holdout_rows: int
    metrics: dict[str, float | int | str | None] = Field(default_factory=dict)
    baseline_metrics: dict[str, float | int | str | None] = Field(default_factory=dict)
    label_provenance: str
    uncertainty_status: Literal["NOT_VALIDATED"]
    production_activation: bool = False
    research_only: bool = True
    benchmark_sample_available: bool = False
    limitations: list[str] = Field(default_factory=list)

