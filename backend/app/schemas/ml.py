"""Phase 10 ML capability contract."""

from typing import Literal

from pydantic import BaseModel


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
