"""Grammar Practice API contracts."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

Difficulty = Literal["basic", "intermediate", "advanced"]
QuestionType = Literal["multiple_choice", "fill_blank", "correction", "selection", "transformation"]


class GrammarQuestionRead(BaseModel):
    id: str
    topic: str
    difficulty: Difficulty
    question_type: QuestionType
    prompt: str
    options: list[str] = Field(default_factory=list)


class GrammarTopicRead(BaseModel):
    topic: str
    question_count: int
    difficulties: list[Difficulty]


class GrammarSessionStart(BaseModel):
    topic: str = Field(min_length=1, max_length=100)
    difficulty: Difficulty
    question_limit: int = Field(default=10, ge=5, le=15)


class GrammarSessionRead(BaseModel):
    id: int
    topic: str
    difficulty: Difficulty
    questions: list[GrammarQuestionRead]
    total_questions: int
    correct_count: int
    score_percent: float | None
    duration_seconds: int
    status: Literal["started", "completed"]
    created_at: datetime
    completed_at: datetime | None


class GrammarSubmit(BaseModel):
    answers: dict[str, str] = Field(default_factory=dict)
    duration_seconds: int = Field(default=0, ge=0, le=86_400)


class GrammarQuestionResult(BaseModel):
    question_id: str
    student_answer: str
    correct: bool
    correct_answer: str
    grammar_rule: str
    explanation: str
    explanation_urdu: str
    correct_sentence: str
    question_type: QuestionType


class GrammarSubmitRead(BaseModel):
    session: GrammarSessionRead
    results: list[GrammarQuestionResult]
    incorrect_question_ids: list[str]


class GrammarSessionHistoryRead(BaseModel):
    id: int
    topic: str
    difficulty: Difficulty
    total_questions: int
    correct_count: int
    score_percent: float | None
    duration_seconds: int
    status: Literal["started", "completed"]
    created_at: datetime
    completed_at: datetime | None
