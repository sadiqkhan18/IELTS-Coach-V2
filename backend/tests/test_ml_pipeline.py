from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace

import pytest

from app.ml.dataset import build_training_rows, write_training_csv
from app.ml.consent import ConsentManifestError, load_consented_user_ids
from app.ml.eda import profile_frame
from app.ml.validation import activation_gate
from app.ml.pipeline import ALGORITHM_SPECS, MLPipelineError, load_training_frame
from app.services.ml_service import MLService


def test_ml_status_is_explicit_and_lists_five_baselines() -> None:
    status = MLService().status()

    assert status["phase"] == "10"
    assert status["capability"] in {"unavailable", "dataset_configured", "trained"}
    assert [item.name for item in ALGORITHM_SPECS] == [
        "linear_regression",
        "random_forest_regressor",
        "logistic_regression",
        "decision_tree_classifier",
        "kmeans",
    ]
    assert len(status["algorithms"]) == 5


def test_training_loader_rejects_missing_real_dataset(tmp_path: Path) -> None:
    with pytest.raises(MLPipelineError, match="does not exist"):
        load_training_frame(tmp_path / "missing.csv", minimum_rows=20)


def test_feature_export_requires_prior_history_and_never_invents_first_attempt() -> None:
    base_time = datetime(2026, 1, 1, tzinfo=timezone.utc)
    sessions = [
        SimpleNamespace(user_id=7, skill="reading", score=5.0, duration_seconds=600, completed_at=base_time),
        SimpleNamespace(user_id=7, skill="reading", score=None, duration_seconds=600, completed_at=base_time.replace(day=2)),
        SimpleNamespace(user_id=7, skill="reading", score=6.0, duration_seconds=600, completed_at=base_time.replace(day=3)),
    ]

    rows = build_training_rows(sessions, {7: 7.0})

    assert len(rows) == 1
    assert rows[0]["prior_recent_score"] == 5.0
    assert rows[0]["score"] == 6.0


def test_training_csv_pseudonymizes_database_user_ids(tmp_path: Path) -> None:
    destination = write_training_csv([{"user_id": 7, "skill": "reading", "completed_at": "2026-01-01", "prior_mean_score": 5.0, "prior_recent_score": 5.0, "prior_session_count": 1, "prior_active_minutes": 10.0, "duration_minutes": 10.0, "target_band": 7.0, "skill_code": 1, "score": 6.0, "target_met": 0}], tmp_path / "features.csv")

    content = destination.read_text(encoding="utf-8")
    assert ",7," not in content
    assert "phase10-learner" not in content


def test_consent_manifest_requires_explicit_ml_training_scope(tmp_path: Path) -> None:
    manifest = tmp_path / "consent.csv"
    manifest.write_text("user_id,consented_at,scope\n7,2026-12-24T00:00:00Z,ml_training\n8,2026-12-24T00:00:00Z,analytics_only\n", encoding="utf-8")

    assert load_consented_user_ids(manifest) == {7}

    invalid = tmp_path / "invalid.csv"
    invalid.write_text("user_id,consented_at,scope\n8,2026-12-24T00:00:00Z,analytics_only\n", encoding="utf-8")
    with pytest.raises(ConsentManifestError, match="no ml_training consent"):
        load_consented_user_ids(invalid)


def test_prediction_returns_insufficient_data_without_inventing_a_score() -> None:
    result = MLService().predict_for_user([], 6.5, "speaking")

    assert result["capability"] == "insufficient_data"
    assert result["predicted_score"] is None
    assert result["recommendations"]


def test_eda_profile_is_aggregate_only() -> None:
    pd = pytest.importorskip("pandas")
    profile = profile_frame(pd.DataFrame([
        {"user_id": "opaque-a", "skill": "reading", "score": 6.0, "target_met": 0, "duration_minutes": 10.0},
        {"user_id": "opaque-b", "skill": "speaking", "score": 7.0, "target_met": 1, "duration_minutes": 20.0},
    ]))

    assert profile["row_count"] == 2
    assert "user_ids" not in profile
    assert profile["target_balance"] == {"0": 1, "1": 1}


def test_ml_activation_gate_rejects_unreviewed_artifacts(tmp_path: Path) -> None:
    manifest = {"phase": "10", "dataset_sha256": "abc", "feature_columns": ["score"], "algorithms": [{"name": spec.name} for spec in ALGORITHM_SPECS], "evaluation": {"metrics_are_holdout": True}}

    active, reasons = activation_gate(manifest, tmp_path)

    assert active is False
    assert any("validation review" in reason for reason in reasons)
    assert any("calibration" in reason for reason in reasons)
