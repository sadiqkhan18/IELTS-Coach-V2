import pytest

from app.services.phase06_model_service import (
    infer_early_warning,
    infer_pronunciation,
    infer_writing,
    manifest_status,
)


def _early_features() -> dict[str, float]:
    return {name: 0.5 for name in (
        "total_clicks", "active_days", "unique_resources", "interaction_count",
        "first_active_day", "max_daily_clicks", "avg_clicks_per_active_day",
        "week1_clicks", "week2_clicks", "week3_clicks", "week4_clicks",
        "active_weeks", "days_since_last_activity",
    )}


def _essay() -> str:
    return " ".join([
        "Learners should practise consistently because deliberate reading and writing improve confidence."
    ] * 45)


def test_supplied_manifests_are_available_and_hash_verified() -> None:
    status = manifest_status()
    assert {name for name, value in status.items() if value["available"]} == {
        "early_warning", "pronunciation", "writing"
    }
    assert all(value["hash_verified"] for value in status.values())
    assert all(value["research_only"] and not value["production_activation"] for value in status.values())
    assert all(not value["loaded"] for value in status.values())


def test_early_warning_uses_actual_artifact_but_is_not_production() -> None:
    result = infer_early_warning(_early_features())
    assert result["research_only"] is True
    assert result["production_activation"] is False
    assert result["prediction"] in (0, 1)
    assert 0 <= result["probability"] <= 1
    assert result["model_identifier"] == "phase06.early_warning.random_forest"
    assert result["inference_latency_ms"] >= 0
    assert result["execution_id"].startswith("phase06-")
    assert len(result["artifact_sha256"]) == 64
    assert manifest_status()["early_warning"]["loaded"] is True


def test_early_warning_rejects_incomplete_feature_contract() -> None:
    with pytest.raises(ValueError, match="Missing approved"):
        infer_early_warning({})

    invalid = _early_features()
    invalid["unexpected"] = 1.0
    with pytest.raises(ValueError, match="Unsupported"):
        infer_early_warning(invalid)


def test_writing_artifact_requires_research_minimum_and_stays_gated() -> None:
    with pytest.raises(ValueError, match="at least 250 words"):
        infer_writing("too short", "Discuss both views.")
    result = infer_writing(_essay(), "Some people think independent study is better than classroom learning.")
    assert result["research_only"] is True
    assert result["production_activation"] is False
    assert result["uncertainty_status"] == "NOT_VALIDATED"
    assert result["model_identifier"] == "phase06.writing.tfidf_ridge"
    assert result["inference_latency_ms"] >= 0


def test_pronunciation_artifact_preserves_uncertainty_gate() -> None:
    with pytest.raises(ValueError, match="768-value"):
        infer_pronunciation([0.0], "AA", 1.2)
    result = infer_pronunciation([0.0] * 768, "AA", 1.2)
    assert result["research_only"] is True
    assert result["evidence_status"] == "NOT_ENOUGH_EVIDENCE"
    assert result["score_range"] is None
    assert result["model_identifier"] == "phase06.pronunciation.random_forest"
    assert result["inference_latency_ms"] >= 0
    assert result["execution_id"].startswith("phase06-")
    assert len(result["artifact_sha256"]) == 64


def test_pronunciation_rejects_non_finite_features() -> None:
    embedding = [0.0] * 768
    embedding[12] = float("nan")
    with pytest.raises(ValueError, match="finite"):
        infer_pronunciation(embedding, "AA", 1.2)
