"""Activation gates for Phase 10 artifacts consumed during Phase 12 validation."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from app.ml.pipeline import ALGORITHM_SPECS


def activation_gate(manifest: dict[str, Any] | None, artifact_directory: Path) -> tuple[bool, list[str]]:
    reasons: list[str] = []
    if not manifest or manifest.get("phase") != "10":
        reasons.append("Phase 10 manifest is missing or invalid")
        return False, reasons
    expected = {spec.name for spec in ALGORITHM_SPECS}
    declared = {item.get("name") for item in manifest.get("algorithms", []) if isinstance(item, dict)}
    if declared != expected:
        reasons.append("manifest algorithm registry does not match the approved five algorithms")
    if not manifest.get("dataset_sha256") or not manifest.get("feature_columns"):
        reasons.append("dataset hash and feature schema are required")
    evaluation = manifest.get("evaluation") if isinstance(manifest.get("evaluation"), dict) else {}
    if evaluation.get("metrics_are_holdout") is not True:
        reasons.append("holdout evaluation is not recorded")
    if evaluation.get("validation_reviewed") is not True:
        reasons.append("independent validation review is not recorded")
    if not (isinstance(manifest.get("calibration"), dict) and manifest["calibration"].get("available") is True):
        reasons.append("calibration analysis is missing")
    if not (isinstance(manifest.get("subgroup_analysis"), dict) and manifest["subgroup_analysis"].get("available") is True):
        reasons.append("subgroup analysis is missing")
    missing_artifacts = [name for name in expected if not (artifact_directory / f"{name}.joblib").is_file()]
    if missing_artifacts:
        reasons.append(f"missing artifacts: {', '.join(sorted(missing_artifacts))}")
    if manifest.get("activation_approved") is not True:
        reasons.append("explicit activation approval is missing")
    return not reasons, reasons
