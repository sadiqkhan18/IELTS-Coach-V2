"""Speech API schemas."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class SpeechStatus(BaseModel):
    whisper: dict[str, object]
    piper: dict[str, object]
    mfa: dict[str, object]
    wav2vec2: dict[str, object] = Field(default_factory=dict)
    groq: dict[str, object] = Field(default_factory=dict)


class AlignmentJobResponse(BaseModel):
    job_id: str
    skill: Literal["reading", "pronunciation", "speaking"]
    status: Literal["queued", "running", "completed", "failed", "timeout", "cancelled", "interrupted"]
    created_at: datetime
    updated_at: datetime
    expires_at: datetime
    result: dict[str, object] | None = None
    error: str | None = None
    cancellation_requested: bool = False


class TranscriptionResponse(BaseModel):
    text: str
    language: str
    duration_seconds: float | None
    words: list[dict[str, object]] = Field(default_factory=list)
    provider: str = "faster_whisper"


class AlignedWord(BaseModel):
    id: str | None = None
    reference: str | None = None
    actual: str | None = None
    reference_surface: str | None = None
    actual_surface: str | None = None
    status: str
    classification: str | None = None
    match_kind: str | None = None
    reference_index: int | None = None
    actual_index: int | None = None
    reference_start: int | None = None
    reference_end: int | None = None
    actual_start: float | None = None
    actual_end: float | None = None
    timestamp_available: bool = False
    evidence_source: str = "transcript"
    uncertainty: str | None = None
    pronunciation_status: str = "NOT_ENOUGH_EVIDENCE"
    pronunciation_confidence: float | None = None
    phonemes: list[dict[str, object]] = Field(default_factory=list)


class SpeechAnalysisResponse(BaseModel):
    overall_score: float
    alignment_score: float
    fluency_score: float
    pace_wpm: float
    pause_count: int
    duration_seconds: float | None
    spoken_word_count: int = 0
    active_speech_seconds: float | None = None
    pause_duration_seconds: float | None = None
    transcript: str
    strengths: list[str]
    improvements: list[str]
    words: list[AlignedWord]
    pronunciation: dict[str, object] = Field(default_factory=dict)
    transcription_provider: str = "faster_whisper"


class SynthesisRequest(BaseModel):
    text: str = Field(min_length=1, max_length=5_000)
