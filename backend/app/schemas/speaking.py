"""Speaking examiner API contracts."""

from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.practice import FeedbackRead
from app.schemas.pronunciation import ForcedAlignmentEvidence
from app.schemas.speech import SpeechAnalysisResponse


class SpeakingDetailedFeedback(BaseModel):
    pronunciation: dict[str, object]
    grammar_findings: list[dict[str, object]] = Field(default_factory=list)
    fluency: dict[str, object]
    filler_words: list[str] = Field(default_factory=list)
    filler_events: list[dict[str, object]] = Field(default_factory=list)
    speaking_speed_wpm: float
    vocabulary: dict[str, object]
    sample_answer: str | None = None
    sample_answer_status: Literal["qwen3", "groq", "unavailable"]
    follow_up_questions: list[str] = Field(default_factory=list)
    follow_up_source: Literal["qwen3", "groq", "catalog_fallback", "unavailable"]
    rag_sources: list[dict[str, object]] = Field(default_factory=list)
    recording_available: bool = False
    model_versions: dict[str, str | None] = Field(default_factory=dict)


class SpeakingExaminerResponse(BaseModel):
    part: Literal[1, 2, 3]
    prompt: str
    session_id: int
    transcript: str
    duration_seconds: float | None
    feedback: FeedbackRead
    speech_analysis: SpeechAnalysisResponse
    details: SpeakingDetailedFeedback
    word_timings: list[dict[str, object]] = Field(default_factory=list)
    recording_url: str | None = None
    forced_alignment: ForcedAlignmentEvidence | None = None
    alignment_job_id: str | None = None


class SpeakingExaminerPrompt(BaseModel):
    part: Literal[1, 2, 3]
    prompt: str = Field(min_length=10)


class SpeakingFollowUpRequest(BaseModel):
    part: Literal[1, 2, 3]
    prompt: str = Field(min_length=10, max_length=5_000)
    transcript: str = Field(min_length=1, max_length=10_000)


class SpeakingFollowUpResponse(BaseModel):
    questions: list[str] = Field(default_factory=list)
    source: Literal["qwen3", "catalog_fallback", "unavailable"]
    rag_sources: list[dict[str, object]] = Field(default_factory=list)


class SpeakingHistoryItem(BaseModel):
    session_id: int
    part: Literal[1, 2, 3] | None
    prompt: str
    transcript: str
    score: float | None
    duration_seconds: int
    completed_at: str
    recording_url: str | None = None
    score_unavailable_reason: str | None = None


class SpeakingCatalogItem(BaseModel):
    id: str
    part: Literal[1, 2, 3]
    topic: str
    difficulty: str
    question_type: str
    prompt: str
    related_cue_card: str | None = None
    bullet_points: list[str] = Field(default_factory=list)
    preparation_seconds: int = 0
    suggested_response_seconds: int
    source: str


class SpeakingCatalogResponse(BaseModel):
    part_1_count: int
    part_2_count: int
    part_3_count: int
    part_1: list[SpeakingCatalogItem]
    part_2: list[SpeakingCatalogItem]
    part_3: list[SpeakingCatalogItem]


class SpeakingMockTurnInput(BaseModel):
    part: Literal[1, 2, 3]
    prompt: str = Field(min_length=10, max_length=5_000)
    transcript: str = Field(default="", max_length=10_000)
    evidence_mode: Literal["audio", "text"]
    session_id: int | None = None
    score: float | None = Field(default=None, ge=0, le=9)


class SpeakingMockCompleteRequest(BaseModel):
    turns: list[SpeakingMockTurnInput] = Field(min_length=3, max_length=12)
    duration_seconds: int = Field(default=0, ge=0, le=3_600)
    attempt_id: str | None = Field(default=None, min_length=8, max_length=120)


class SpeakingMockCompleteResponse(BaseModel):
    session_id: int
    turn_count: int
    audio_turns: int
    text_only_turns: int
    duration_seconds: int
    assessment_status: Literal["estimated", "feedback_only"]
    available_scoring_criteria: list[str]
    pronunciation_status: Literal["unavailable", "alignment_evidence_only"]
    mean_coaching_band: float | None = None
    summary: str
    uncertainty: str


class SpeakingMistakeRead(BaseModel):
    id: int
    session_id: int | None
    part: int | None
    prompt: str
    category: str
    evidence: str
    correction: str
    character_start: int | None = None
    character_end: int | None = None
    occurred_at: str


class SpeakingMistakeCreate(BaseModel):
    session_id: int
    word: str = Field(min_length=1, max_length=120)
    context: str = Field(default="", max_length=500)
