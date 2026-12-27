"""Typed response contracts for a future pronunciation integration phase."""

from __future__ import annotations

from enum import Enum

from pydantic import BaseModel, ConfigDict, Field


class PronunciationAssessmentStatus(str, Enum):
    AVAILABLE = "AVAILABLE"
    NOT_ENOUGH_EVIDENCE = "NOT_ENOUGH_EVIDENCE"
    UNSUPPORTED = "UNSUPPORTED"
    PROCESSING_FAILED = "PROCESSING_FAILED"


class NativeScoreRange(BaseModel):
    model_config = ConfigDict(extra="forbid")

    lower: float = Field(ge=0.0, le=2.0)
    upper: float = Field(ge=0.0, le=2.0)


class PhonemeEvidenceSummary(BaseModel):
    model_config = ConfigDict(extra="forbid")

    observations: int = Field(default=0, ge=0)
    alignment_quality: str | None = None
    interval_width: float | None = Field(default=None, ge=0.0)
    explanation: str


class WeakestPhonemeRecommendation(BaseModel):
    model_config = ConfigDict(extra="forbid")

    phoneme: str
    ipa: str
    observations: int = Field(default=0, ge=0)
    predicted_score: float | None = Field(default=None, ge=0.0, le=2.0)
    score_range: NativeScoreRange | None = None
    evidence_status: PronunciationAssessmentStatus
    reason: str
    practice_words: list[str] = Field(default_factory=list)
    personalized: bool = False


class PronunciationAssessmentContract(BaseModel):
    model_config = ConfigDict(extra="forbid")

    assessment_status: PronunciationAssessmentStatus
    native_score: float | None = Field(default=None, ge=0.0, le=2.0)
    native_score_scale: str = "SpeechOcean762 phone accuracy; native 0.0-2.0 scale"
    score_range: NativeScoreRange | None = None
    evidence_summary: PhonemeEvidenceSummary
    insufficient_evidence_reason: str | None = None
    weakest_phonemes: list[WeakestPhonemeRecommendation] = Field(default_factory=list)
    general_practice_suggestions: list[WeakestPhonemeRecommendation] = Field(default_factory=list)
    model_version: str
    calibration_version: str
    validation_status: str
    research_only: bool = True
