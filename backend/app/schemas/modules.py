"""Speaking and listening module schemas."""

from typing import Literal

from pydantic import BaseModel, Field


class SpeakingPart(BaseModel):
    part: int
    title: str
    preparation_seconds: int
    response_seconds: int
    questions: list[str]
    cue_card: str | None = None
    cue_cards: list[str] = Field(default_factory=list)
    bullet_points: list[str] = Field(default_factory=list)


class ListeningQuestion(BaseModel):
    id: str
    prompt: str
    options: list[str] = Field(default_factory=list)


class ListeningModuleRead(BaseModel):
    id: str
    title: str
    accent: str
    duration_minutes: int
    audio_available: bool
    questions: list[ListeningQuestion]


class ListeningMockRead(BaseModel):
    id: str
    title: str
    duration_minutes: int
    total_questions: int
    sections: list[ListeningModuleRead]


class ListeningAnswerSubmission(BaseModel):
    answers: dict[str, str] = Field(default_factory=dict)
    duration_seconds: int = Field(default=0, ge=0, le=86_400)
    mode: Literal["practice", "mock"] = "practice"


class ListeningAnswerResult(BaseModel):
    question_id: str
    correct: bool
    selected_answer: str | None
    correct_answer: str
    explanation: str


class ListeningGradeResponse(BaseModel):
    module_id: str
    session_id: int | None = None
    correct_answers: int
    total_questions: int
    percentage: float
    estimated_band: float | None = None
    results: list[ListeningAnswerResult]
    mode: Literal["practice", "mock"] = "practice"
    rag_sources: list[dict[str, object]] = Field(default_factory=list)


class ListeningMockGradeResponse(BaseModel):
    mock_id: str
    session_id: int | None = None
    mode: Literal["mock"]
    correct_answers: int
    total_questions: int
    percentage: float
    estimated_band: float | None
    incorrect_answers: int
    unanswered_questions: int
    transcript_by_section: dict[str, str] = Field(default_factory=dict)
    results: list[ListeningAnswerResult]
    rag_sources: list[dict[str, object]] = Field(default_factory=list)


class ListeningTestSummary(BaseModel):
    id: str
    title: str
    difficulty: str
    duration_minutes: int
    total_questions: int
    section_count: int
    completed_attempts: int = 0
    last_score: float | None = None
    availability: str
    audio_available: bool
    audio_note: str


class ListeningAdvancedQuestion(BaseModel):
    id: str
    number: int
    question_type: str
    prompt: str
    options: list[str] = Field(default_factory=list)
    word_limit: int | None = None


class ListeningAdvancedSection(BaseModel):
    id: str
    section_number: int
    title: str
    speaker_context: str
    question_count: int
    audio_available: bool
    audio_source: str
    audio_license: str
    questions: list[ListeningAdvancedQuestion]


class ListeningAdvancedTestRead(BaseModel):
    id: str
    title: str
    difficulty: str
    duration_minutes: int
    total_questions: int
    availability: str
    audio_available: bool
    audio_note: str
    sections: list[ListeningAdvancedSection]


class ListeningAdvancedAnswerSubmission(BaseModel):
    test_id: str
    answers: dict[str, str | list[str] | None] = Field(default_factory=dict)
    duration_seconds: int = Field(default=0, ge=0, le=86_400)
    mode: Literal["mock", "practice"] = "mock"
    attempt_id: str | None = Field(default=None, min_length=8, max_length=120)


class ListeningAdvancedAnswerResult(BaseModel):
    question_id: str
    section_id: str
    question_type: str
    correct: bool
    selected_answer: str | list[str] | None
    correct_answer: str
    explanation: str
    transcript_evidence: str
    audio_timestamps: dict[str, float] | None = None


class ListeningSectionPerformance(BaseModel):
    section_id: str
    section_number: int
    correct_answers: int
    total_questions: int
    percentage: float


class ListeningTypePerformance(BaseModel):
    question_type: str
    correct_answers: int
    total_questions: int
    percentage: float


class ListeningAdvancedGradeResponse(BaseModel):
    test_id: str
    test_title: str
    session_id: int | None = None
    mode: Literal["mock", "practice"]
    correct_answers: int
    total_questions: int
    incorrect_answers: int
    unanswered_questions: int
    percentage: float
    estimated_band: float | None = None
    duration_seconds: int
    section_performance: list[ListeningSectionPerformance]
    question_type_performance: list[ListeningTypePerformance]
    results: list[ListeningAdvancedAnswerResult]
    transcript_by_section: dict[str, str] = Field(default_factory=dict)
    assessment_status: Literal["estimated", "practice_accuracy"]
    audio_evidence_available: bool = False
    raw_score: int | None = None
    accuracy_percentage: float | None = None
    scoring_method: str = "listening_answer_key"
    evidence_status: str = "complete_answer_key"
    rag_sources: list[dict[str, object]] = Field(default_factory=list)


class ListeningMistakeRead(BaseModel):
    id: int
    session_id: int | None
    test_id: str
    section_id: str
    question_id: str
    question_type: str
    student_answer: str | list[str] | None
    correct_answer: str
    explanation: str
    transcript_evidence: str
    audio_timestamps: dict[str, float] | None = None
    occurred_at: str


class ListeningHistoryRead(BaseModel):
    session_id: int
    test_id: str
    test_title: str
    score: float | None
    duration_seconds: int
    completed_at: str
    correct_answers: int
    total_questions: int
