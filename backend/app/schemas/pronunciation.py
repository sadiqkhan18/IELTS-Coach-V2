"""Pronunciation Lab contracts with conservative capability states."""

from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.speech import SpeechAnalysisResponse


class PronunciationStatusResponse(BaseModel):
    capability: Literal["proxy_only", "phoneme_ready_not_activated", "phoneme_boundaries_only"]
    phoneme_level: bool
    phoneme_correctness_available: bool = False
    message: str
    mfa: dict[str, object]


class AlignmentInterval(BaseModel):
    label: str
    start: float = Field(ge=0)
    end: float = Field(ge=0)
    tier: str


class ForcedAlignmentEvidence(BaseModel):
    method: Literal["montreal_forced_aligner"]
    alignment_only: bool = True
    phoneme_level: bool
    phoneme_correctness_available: bool = False
    words: list[AlignmentInterval] = Field(default_factory=list)
    phonemes: list[AlignmentInterval] = Field(default_factory=list)
    message: str


class PronunciationAssessmentResponse(BaseModel):
    session_id: int | None = None
    assessment_status: Literal["proxy", "alignment_only", "unavailable"]
    capability: Literal["proxy_only", "phoneme_boundaries_only"]
    reference_variant: Literal["british", "american"]
    limitation: str
    analysis: SpeechAnalysisResponse
    forced_alignment: ForcedAlignmentEvidence | None = None
    alignment_job_id: str | None = None
    recording_url: str | None = None
