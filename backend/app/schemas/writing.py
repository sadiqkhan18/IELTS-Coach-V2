"""Writing examiner request and response contracts."""

from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.practice import FeedbackRead, PracticeSessionRead

WritingTaskType = Literal["task1", "task2"]
WritingType = Literal["academic", "general"]


class WritingExaminerRequest(BaseModel):
    task_type: WritingTaskType
    writing_type: WritingType = "academic"
    prompt: str = Field(min_length=10, max_length=5_000)
    response_text: str = Field(min_length=1, max_length=20_000)
    duration_seconds: int = Field(default=0, ge=0, le=86_400)
    # The browser keeps this stable while retrying one submission.  The API
    # uses it to return the original persisted result rather than creating a
    # second attempt after a network retry.
    attempt_id: str | None = Field(default=None, min_length=8, max_length=120)
    # Individual practice may be submitted before the IELTS target word count.
    # Such a response receives feedback only; the full mock endpoint remains
    # strict about the official 150/250-word thresholds.
    practice_mode: bool = False


class WritingExaminerResponse(BaseModel):
    task_type: WritingTaskType
    word_count: int
    minimum_words: int
    feedback: FeedbackRead
    session: PracticeSessionRead


class WritingTaskCatalogItem(BaseModel):
    id: str
    task_type: WritingTaskType
    writing_type: WritingType
    title: str
    prompt: str
    instructions: list[str]
    checklist: list[str]
    visual_type: str | None = None
    visual_data: dict[str, object] | None = None
    letter_tone: Literal["formal", "semi-formal", "informal"] | None = None
    category: str
    source: str
    license: str


class WritingCatalogResponse(BaseModel):
    counts: dict[str, int]
    academic_task1: list[WritingTaskCatalogItem]
    general_task1: list[WritingTaskCatalogItem]
    task2: list[WritingTaskCatalogItem]


class WritingMistakeRead(BaseModel):
    id: int
    session_id: int | None = None
    task_type: WritingTaskType | None = None
    category: str
    evidence: str
    correction: str
    explanation: str = ""
    state: str
    occurred_at: str


class WritingVocabularyRequest(BaseModel):
    word: str = Field(min_length=1, max_length=120)
    context: str = Field(default="", max_length=500)


class WritingVocabularyRead(BaseModel):
    id: int
    word: str
    context: str
    state: Literal["saved"]


class WritingMockTaskRequest(BaseModel):
    prompt: str = Field(min_length=10, max_length=5_000)
    response_text: str = Field(min_length=20, max_length=20_000)


class WritingMockRequest(BaseModel):
    task1: WritingMockTaskRequest
    task2: WritingMockTaskRequest
    writing_type: WritingType = "academic"
    duration_seconds: int = Field(default=0, ge=0, le=86_400)


class WritingMockTaskResult(BaseModel):
    word_count: int
    minimum_words: int
    feedback: FeedbackRead


class WritingMockResponse(BaseModel):
    task1: WritingMockTaskResult
    task2: WritingMockTaskResult
    combined_band: float | None
    combined_feedback: FeedbackRead
    session: PracticeSessionRead


class WritingAnalysisRequest(BaseModel):
    """Lightweight draft review request.

    ``revision`` is supplied by the editor and is echoed back so the client
    can discard a response that arrived after the student typed again.
    """

    task_type: WritingTaskType
    writing_type: WritingType = "academic"
    prompt: str = Field(min_length=10, max_length=5_000)
    response_text: str = Field(default="", max_length=20_000)
    revision: int = Field(default=0, ge=0)
    include_estimate: bool = False


class WritingCorrectionCard(BaseModel):
    issue_id: str | None = None
    original: str
    suggestion: str
    explanation: str
    category: Literal["grammar", "spelling", "phrasing", "vocabulary", "coherence"]
    source: str = "surface_rule"
    uncertainty: str | None = None
    start: int = Field(ge=0)
    end: int = Field(ge=0)
    revision: int = Field(ge=0)


class WritingAnalysisResponse(BaseModel):
    task_type: WritingTaskType
    writing_type: WritingType
    analysis_id: str
    revision: int
    offset_encoding: Literal["unicode_code_points"] = "unicode_code_points"
    word_count: int
    minimum_words: int
    minimum_reached: bool
    ready_for_submission: bool
    annotations: list[WritingCorrectionCard] = Field(default_factory=list)
    suggestions: list[str] = Field(default_factory=list)
    feedback: FeedbackRead | None = None
