"""Typed contracts for the protected Vocabulary Builder API."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class VocabularyCatalogEntry(BaseModel):
    word: str
    lemma: str
    definition: str
    urdu_meaning: str
    category: str
    part_of_speech: str
    collocations: list[str] = Field(default_factory=list)
    synonyms: list[str] = Field(default_factory=list)
    antonyms: list[str] = Field(default_factory=list)
    word_family: list[str] = Field(default_factory=list)
    example: str
    source: str
    license: str
    ipa: str | None = None
    pronunciation_audio: str | None = None


class VocabularyCatalogResponse(BaseModel):
    entries: list[VocabularyCatalogEntry]
    total: int
    source: str
    license: str


class VocabularyNotebookCreate(BaseModel):
    word: str = Field(min_length=1, max_length=160)
    sense_key: str = Field(default="primary", min_length=1, max_length=160)
    personal_meaning: str | None = Field(default=None, max_length=1_000)
    personal_example: str | None = Field(default=None, max_length=2_000)
    tags: list[str] = Field(default_factory=list, max_length=12)
    source_module: str = Field(default="vocabulary", min_length=1, max_length=40)
    source_reference: str | None = Field(default=None, max_length=160)
    source_context: str | None = Field(default=None, max_length=2_000)


class VocabularyNotebookUpdate(BaseModel):
    personal_meaning: str | None = Field(default=None, max_length=1_000)
    personal_example: str | None = Field(default=None, max_length=2_000)
    tags: list[str] | None = Field(default=None, max_length=12)


class VocabularyNotebookRead(BaseModel):
    id: int
    word: str
    sense_key: str
    personal_meaning: str | None
    personal_example: str | None
    tags: list[str] | None
    source_module: str
    source_reference: str | None
    source_context: str | None
    review_state: str
    review_count: int
    success_count: int
    incorrect_count: int
    interval_days: int
    saved_at: datetime
    last_reviewed_at: datetime | None
    next_due_at: datetime | None
    dictionary: VocabularyCatalogEntry | None = None


class VocabularyReviewRequest(BaseModel):
    response: Literal["again", "hard", "good", "easy"]
    client_review_id: str = Field(min_length=8, max_length=80)


class VocabularyReviewRead(BaseModel):
    id: int
    vocabulary_id: int
    response: str
    was_correct: bool
    reviewed_at: datetime
    next_due_at: datetime


class VocabularySummary(BaseModel):
    total_saved: int
    new_count: int
    learning_count: int
    due_count: int
    mastered_count: int
    reviewed_count: int
    accuracy: float | None
    saved_today: int


class VocabularyDueResponse(BaseModel):
    entries: list[VocabularyNotebookRead]
    total_due: int


class VocabularyQuizRequest(BaseModel):
    topic: str = Field(default="all", max_length=80)
    quiz_kind: Literal["meaning", "multiple_choice"] = "multiple_choice"
    length: int = Field(default=5, ge=3, le=10)


class VocabularyQuizQuestion(BaseModel):
    id: str
    word: str
    prompt: str
    options: list[str]


class VocabularyQuizRead(BaseModel):
    id: int
    topic: str
    quiz_kind: str
    questions: list[VocabularyQuizQuestion]


class VocabularyQuizAnswerRequest(BaseModel):
    answers: dict[str, str] = Field(default_factory=dict, max_length=10)


class VocabularyQuizResult(BaseModel):
    id: int
    score: int
    total: int
    results: list[dict[str, object]]
