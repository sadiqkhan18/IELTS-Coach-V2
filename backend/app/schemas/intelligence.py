"""Contracts for the evidence-led Phase 10 dashboard and mistake notebook."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class DashboardScorePoint(BaseModel):
    score: float
    completed_at: datetime
    label: str
    series_key: str
    source_session_id: int


class DashboardSkillCard(BaseModel):
    skill: Literal["speaking", "writing", "reading", "listening"]
    latest_score: float | None
    latest_score_label: str | None
    latest_completed_at: datetime | None
    assessment_count: int
    activity_events: int
    active_time_seconds: int
    target_band: float
    score_points: list[DashboardScorePoint] = Field(default_factory=list)
    weaknesses: list[str] = Field(default_factory=list)
    recommendation_title: str
    recommendation_reason: str
    recommendation_route: str


class DashboardActivityPoint(BaseModel):
    date: str
    event_count: int
    completed_assessments: int
    active_minutes: int


class DashboardAssessment(BaseModel):
    id: int
    skill: Literal["speaking", "writing", "reading", "listening"]
    title: str
    source: str
    assessment_status: str
    score: float | None
    score_label: str
    completed_at: datetime
    route: str


class DashboardDailySummary(BaseModel):
    activities_completed: int
    skills_practised: list[str]
    mistakes_recorded: int
    vocabulary_reviews_completed: int
    reading_pages_visited: int
    has_activity: bool


class DashboardVocabularyWidget(BaseModel):
    total_saved: int
    due_count: int
    learning_count: int
    mastered_count: int
    accuracy: float | None
    reviewed_count: int
    review_route: str = "/vocabulary"


class DashboardLibraryWidget(BaseModel):
    book_id: int | None
    title: str | None
    last_page: int | None
    page_count: int | None
    progress_percent: int | None
    saved_word_count: int
    bookmark_count: int
    reader_route: str | None


class DashboardTutorWidget(BaseModel):
    conversation_id: int | None
    title: str | None
    last_updated_at: datetime | None
    tutor_route: str = "/tutor"


class DashboardRecommendation(BaseModel):
    title: str
    reason: str
    route: str
    duration_minutes: int
    source: Literal["rule_based", "validated_model"]


class DashboardOverview(BaseModel):
    user_name: str
    greeting: str
    target_band: float
    timezone: str
    window: Literal["today", "week", "30d", "all"]
    window_start: datetime
    daily: DashboardDailySummary
    skill_cards: list[DashboardSkillCard]
    activity_series: list[DashboardActivityPoint]
    recent_assessments: list[DashboardAssessment]
    vocabulary: DashboardVocabularyWidget
    library: DashboardLibraryWidget
    tutor: DashboardTutorWidget
    recommendations: list[DashboardRecommendation]
    mistakes_route: str = "/mistakes"
    history_route: str = "/history"
    ml_route: str = "/ml-analytics"


class MistakeRecord(BaseModel):
    id: str
    skill: str
    category: str
    evidence: str
    correction: str
    explanation: str
    source_label: str
    occurred_at: datetime
    source_session_id: int | None
    source_route: str
    reviewed: bool = False
    recurring_count: int = 1
    recording_url: str | None = None


class MistakeNotebookResponse(BaseModel):
    items: list[MistakeRecord]
    total: int
    unresolved_count: int
    recurring_count: int


class MLResearchModel(BaseModel):
    name: str
    status: str
    dataset: str
    target: str
    metrics: dict[str, float | int | str | bool | None] = Field(default_factory=dict)
    limitations: list[str] = Field(default_factory=list)


class MLResearchSection(BaseModel):
    title: str
    status: str
    dataset: str
    target: str
    models: list[MLResearchModel] = Field(default_factory=list)
    metrics: dict[str, float | int | str | None] = Field(default_factory=dict)
    limitations: list[str] = Field(default_factory=list)


class MLResearchStatus(BaseModel):
    production_capability: str
    production_message: str
    algorithms: list[dict[str, str]]
    gate_reasons: list[str]
    oulad: MLResearchSection
    speechocean762: MLResearchSection
    early_warning: MLResearchSection | None = None
    pronunciation: MLResearchSection | None = None
    writing: MLResearchSection | None = None
