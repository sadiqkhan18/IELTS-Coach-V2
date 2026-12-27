"""Typed contracts for the deterministic Phoneme Academy."""

from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class PhonemeSummary(BaseModel):
    id: str
    symbol: str
    category: str
    category_label: str
    sound_name: str
    example_words: list[str]


class PhonemeLesson(PhonemeSummary):
    accent: str
    english_explanation: str
    roman_urdu_explanation: str
    spelling_patterns: list[str]
    practice_sentences: list[str]
    similar_sound: dict[str, Any] | None
    common_confusion: str
    reference_audio_note: str
    speech_identifier: str | None
    quiz: list[dict[str, Any]]
    curriculum_version: str


class PhonemeProgress(BaseModel):
    lesson_id: str
    status: str
    answered_question_count: int = 0
    correct_answer_count: int = 0
    attempt_count: int = 0
    latest_accuracy: float | None = None
    last_practiced_at: datetime | None = None
    curriculum_version: str


class PhonemeProgressUpdate(BaseModel):
    status: str = Field(pattern="^(not_started|in_progress|completed)$")
    answered_question_count: int = Field(default=0, ge=0)


class PhonemeQuizSubmission(BaseModel):
    answers: dict[str, str] = Field(default_factory=dict)
    attempt_id: str = Field(min_length=8, max_length=120)


class PhonemeQuizResponse(BaseModel):
    lesson_id: str
    attempt_id: str
    total_questions: int
    correct_answers: int
    incorrect_answers: int
    unanswered_questions: int
    accuracy_percent: float
    results: list[dict[str, Any]]
    progress: PhonemeProgress
