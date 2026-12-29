"""AI provider and retrieval status contracts."""

from typing import Literal

from pydantic import BaseModel, Field


class AIStatus(BaseModel):
    provider: str
    model: str
    preferred_provider: str
    groq_enabled: bool
    groq_configured: bool
    groq_api_available: bool
    groq_model: str
    groq_model_available: bool
    groq_installed_models: list[str] = Field(default_factory=list)
    ollama_configured: bool
    ollama_server_available: bool
    ollama_model_available: bool
    ollama_version: str | None
    installed_models: list[str] = Field(default_factory=list)
    fallback_available: bool
    rag_available: bool
    rag_chunks: int


class CloudQuotaStatus(BaseModel):
    enabled: bool
    consented: bool
    usage_date: str
    request_count: int
    request_limit: int
    audio_seconds: float
    audio_seconds_limit: int


class TutorConversationCreate(BaseModel):
    title: str | None = Field(default=None, max_length=160)
    personalization_enabled: bool = True


class TutorConversationRead(BaseModel):
    id: int
    title: str
    personalization_enabled: bool
    created_at: str
    updated_at: str


class TutorMessageCreate(BaseModel):
    content: str = Field(min_length=1, max_length=4_000)
    personalization_enabled: bool | None = None
    correction_preference: Literal["immediate", "gentle", "end_of_session", "conversation_only"] = "gentle"


class TutorMessageRead(BaseModel):
    id: int
    role: str
    content: str
    tool_names: list[str] = Field(default_factory=list)
    sources: list[dict[str, object]] = Field(default_factory=list)
    actions: list[dict[str, object]] = Field(default_factory=list)
    quiz: dict[str, object] | None = None
    corrections: list[dict[str, object]] = Field(default_factory=list)
    mode: str = "free_conversation"
    provider: str = "rule_based"
    uncertainty: str | None = None
    timings_ms: dict[str, float] | None = None
    created_at: str


class TutorConversationDetail(TutorConversationRead):
    messages: list[TutorMessageRead] = Field(default_factory=list)


class TutorQuizRequest(BaseModel):
    topic: str = Field(default="grammar", min_length=2, max_length=80)
    kind: str = Field(default="mcq", min_length=2, max_length=30)


class TutorQuizAnswerRequest(BaseModel):
    answers: dict[str, str] = Field(default_factory=dict, max_length=10)


class TutorActionConfirmation(BaseModel):
    action: str = Field(min_length=1, max_length=80)
    confirmed: bool = False
    value: int | None = Field(default=None, ge=15, le=240)


class TutorActionResult(BaseModel):
    applied: bool
    message: str
    action: str


class TutorQuizResult(BaseModel):
    message_id: int
    quiz: dict[str, object]


class TutorQuizAnswerResult(BaseModel):
    score: int
    total: int
    results: list[dict[str, object]]


class TutorLearningSummary(BaseModel):
    period: Literal["today", "yesterday", "week"]
    timezone: str
    start: str
    end: str
    total_activities: int
    total_mistakes: int
    skills: dict[str, dict[str, object]]
    message: str
