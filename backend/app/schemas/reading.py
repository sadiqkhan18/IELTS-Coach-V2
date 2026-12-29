"""Reading practice API contracts."""

from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.speech import SpeechAnalysisResponse
from app.schemas.pronunciation import ForcedAlignmentEvidence

ReadingQuestionType = Literal[
    "multiple_choice",
    "true_false_not_given",
    "yes_no_not_given",
    "matching_headings",
    "matching_information",
    "sentence_completion",
    "summary_completion",
    "short_answer",
]


class ReadingQuestionRead(BaseModel):
    id: str
    question_type: ReadingQuestionType
    prompt: str
    options: list[str] = Field(default_factory=list)
    word_limit: int | None = Field(default=None, ge=1)


class ReadingPassageRead(BaseModel):
    id: str
    content_version: str
    title: str
    topic: str
    difficulty: str
    track: Literal["academic", "general_training"] = "academic"
    category: str
    source: str
    license: str
    duration_minutes: int
    passage: str
    questions: list[ReadingQuestionRead]


class ReadingAnswerSubmission(BaseModel):
    answers: dict[str, str] = Field(default_factory=dict)
    duration_seconds: int = Field(default=0, ge=0, le=86_400)
    mode: Literal["practice", "mock"] = "practice"


class ReadingAnswerResult(BaseModel):
    question_id: str
    question_type: ReadingQuestionType
    correct: bool
    selected_answer: str | None
    correct_answer: str
    evidence: str
    evidence_start: int | None = None
    evidence_end: int | None = None
    explanation: str


class ReadingGradeResponse(BaseModel):
    passage_id: str
    session_id: int | None = None
    mode: Literal["practice", "mock"]
    correct_answers: int
    total_questions: int
    percentage: float
    estimated_band: float | None
    raw_score: int | None = None
    accuracy_percentage: float | None = None
    scoring_method: str = "reading_answer_key"
    evidence_status: str = "complete_answer_key"
    rag_sources: list[dict[str, object]] = Field(default_factory=list)
    results: list[ReadingAnswerResult]


class ReadingTestRead(BaseModel):
    id: str
    title: str
    track: Literal["academic", "general_training"] = "academic"
    duration_minutes: int
    total_questions: int
    hints_available: bool
    passages: list[ReadingPassageRead]


class ReadingTestGradeResponse(BaseModel):
    test_id: str
    track: Literal["academic", "general_training"] = "academic"
    session_id: int | None = None
    mode: Literal["practice", "mock"]
    correct_answers: int
    total_questions: int
    percentage: float
    estimated_band: float | None
    raw_score: int | None = None
    accuracy_percentage: float | None = None
    scoring_method: str = "reading_answer_key"
    evidence_status: str = "complete_answer_key"
    rag_sources: list[dict[str, object]] = Field(default_factory=list)
    results: list[ReadingAnswerResult]


class ReadingReadAloudResponse(BaseModel):
    passage_id: str
    session_id: int | None = None
    assessment_status: Literal["feedback_only", "alignment_only"]
    limitation: str
    analysis: SpeechAnalysisResponse
    forced_alignment: ForcedAlignmentEvidence | None = None
    alignment_job_id: str | None = None
    recording_url: str | None = None


class ReadingWordRetryResponse(BaseModel):
    passage_id: str
    expected_word: str
    recognized_word: str | None
    matched: bool
    transcription_provider: str
    timing_available: bool
    timing: dict[str, float] | None = None
    evidence_source: Literal["groq_whisper", "faster_whisper", "unavailable"]
    limitation: str


class ReadingMistakeRead(BaseModel):
    id: int
    event_type: Literal["reading_mistake", "reading_word_retry"]
    passage_id: str
    question_id: str | None = None
    reference_word: str | None = None
    recognized_word: str | None = None
    category: str
    evidence: dict[str, object]
    occurred_at: str
