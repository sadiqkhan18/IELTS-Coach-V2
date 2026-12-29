"""Phase 10 ML capability contract."""

from typing import Literal

from pydantic import BaseModel, Field


class MLAlgorithmStatus(BaseModel):
    name: str
    task: str
    purpose: str


class MLStatusResponse(BaseModel):
    phase: Literal["10"]
    capability: Literal["unavailable", "dataset_configured", "trained"]
    dataset_configured: bool
    artifact_directory: str
    dependencies: dict[str, bool]
    algorithms: list[MLAlgorithmStatus]
    manifest: dict[str, object] | None
    message: str


class MLPredictionResponse(BaseModel):
    capability: Literal["trained", "rule_based", "insufficient_data"]
    skill: str
    predicted_score: float | None = None
    readiness_probability: float | None = None
    learner_cluster: int | None = None
    recommendations: list[str]
    message: str
    dataset_hash: str | None = None


class ResearchInferenceResponse(BaseModel):
    execution_id: str | None = None
    artifact_sha256: str | None = None
    model_identifier: str | None = None
    research_only: bool = True
    production_activation: bool = False
    model_version: str | None = None
    dataset: str | None = None
    prediction: int | None = None
    probability: float | None = None
    threshold: float | None = None
    task_type: str | None = None
    predicted_band: float | None = None
    native_prediction_0_to_2: float | None = None
    evidence_status: str | None = None
    score_range: dict[str, float] | None = None
    uncertainty_status: str | None = None
    interpretation: str
    algorithm: str | None = None
    input_source: str | None = None
    inference_latency_ms: float | None = None
    limitations: list[str] = Field(default_factory=list)


class EarlyWarningResearchInferenceRequest(BaseModel):
    features: dict[str, float]


class WritingResearchInferenceRequest(BaseModel):
    essay: str = Field(min_length=250)
    question: str = Field(min_length=10, max_length=5000)


class PronunciationResearchInferenceRequest(BaseModel):
    embedding: list[float] = Field(min_length=768, max_length=768)
    base_phoneme: str = Field(min_length=1, max_length=20)
    duration_seconds: float = Field(ge=0, le=120)
