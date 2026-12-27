from types import SimpleNamespace

from app.routers.dashboard import _event_metrics
from app.services.ml_service import MLService


def _event(skill: str | None, duration_seconds: int | None) -> SimpleNamespace:
    return SimpleNamespace(skill=skill, duration_seconds=duration_seconds)


def test_event_metrics_are_grouped_by_skill_and_clamp_bad_durations() -> None:
    metrics = _event_metrics([
        _event("writing", 90),
        _event("writing", -20),
        _event("speaking", None),
        _event("unsupported", 600),
    ])

    assert metrics["writing"] == (2, 90)
    assert metrics["speaking"] == (1, 0)
    assert metrics["reading"] == (0, 0)


def test_ml_research_registry_reports_real_artifacts_without_activation() -> None:
    result = MLService().research_status()

    assert result["oulad"]["status"] == "Research only"
    assert result["oulad"]["target"]
    assert result["speechocean762"]["metrics"]["mfa_alignment_only"] is True
    assert result["production_capability"] in {"unavailable", "dataset_configured", "trained"}
