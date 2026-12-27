"""Adaptive learning plan schemas."""

from typing import Literal

from pydantic import BaseModel

from app.schemas.practice import SkillName


class SkillInsight(BaseModel):
    skill: SkillName
    sessions: int
    activity_events: int = 0
    average_score: float | None
    gap_to_target: float | None
    priority: str
    focus: str


class StudyRecommendation(BaseModel):
    skill: SkillName
    title: str
    reason: str
    duration_minutes: int
    route: str


class MistakeInsight(BaseModel):
    category: str
    message: str
    occurrences: int


class AdaptivePlanResponse(BaseModel):
    target_band: float
    current_average: float | None
    target_gap: float | None
    headline: str
    skill_insights: list[SkillInsight]
    recommendations: list[StudyRecommendation]
    mistake_bank: list[MistakeInsight]
    daily_goal_minutes: int = 30
    weekly_goal_minutes: int = 150
    days_until_exam: int | None = None
    weakest_skills: list[SkillName] = []
    adaptive_difficulty: dict[str, str] = {}
    vocabulary_recommendations: list[str] = []
    grammar_recommendations: list[str] = []
    pronunciation_recommendations: list[str] = []
    spaced_repetition: list[str] = []
    ai_feedback: str | None = None
    ai_feedback_source: Literal["qwen3", "rule_based"] = "rule_based"
