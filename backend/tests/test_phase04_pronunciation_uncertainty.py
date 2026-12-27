"""Regression contracts for Phase 04 calibration and evidence abstention."""

from pathlib import Path
import json

import pandas as pd
import pytest
from pydantic import ValidationError

from app.ml.phoneme_uncertainty import (
    MAX_EDUCATIONAL_INTERVAL_WIDTH,
    PRODUCTION_ACTIVATION,
    build_practice_catalogue,
    clipped_prediction_interval,
    evidence_decision,
    finite_sample_absolute_residual_quantile,
)
from app.schemas.phoneme_uncertainty import NativeScoreRange


def test_finite_sample_conformal_quantile_uses_corrected_order_statistic() -> None:
    assert finite_sample_absolute_residual_quantile([0.1, 0.2, 0.3, 0.4], coverage=0.75) == 0.4


def test_native_interval_is_bounded_without_inventing_a_score() -> None:
    assert clipped_prediction_interval(1.9, 0.4) == (1.5, 2.0)
    assert clipped_prediction_interval(0.1, 0.4) == (0.0, 0.5)
    with pytest.raises(ValueError):
        clipped_prediction_interval(float("nan"), 0.4)


def test_evidence_statuses_cover_processing_unsupported_and_abstention() -> None:
    assert evidence_decision(recording_available=False)["status"] == "PROCESSING_FAILED"
    assert evidence_decision(audio_valid=False)["status"] == "PROCESSING_FAILED"
    assert evidence_decision(alignment_status="failed")["status"] == "PROCESSING_FAILED"
    assert evidence_decision(features_available=False)["status"] == "PROCESSING_FAILED"
    assert evidence_decision(model_available=False)["status"] == "UNSUPPORTED"
    assert evidence_decision(phoneme_supported=False)["status"] == "UNSUPPORTED"
    assert evidence_decision(observation_count=1, interval_width=0.2)["status"] == "NOT_ENOUGH_EVIDENCE"
    assert evidence_decision(observation_count=5, interval_width=MAX_EDUCATIONAL_INTERVAL_WIDTH + 0.01)["status"] == "NOT_ENOUGH_EVIDENCE"


def test_weak_validation_blocks_personalized_availability() -> None:
    decision = evidence_decision(observation_count=5, interval_width=0.2, model_validation_status="weak")
    assert decision["status"] == "NOT_ENOUGH_EVIDENCE"


def test_schema_rejects_invalid_native_score_ranges() -> None:
    with pytest.raises(ValidationError):
        NativeScoreRange(lower=-0.1, upper=1.0)
    with pytest.raises(ValidationError):
        NativeScoreRange(lower=0.0, upper=2.1)


def test_practice_catalogue_is_general_and_complete() -> None:
    catalogue = build_practice_catalogue()
    assert len(catalogue) == 39
    assert all(item["practice_words"] and item["practice_sentence"] and item["ipa"] for item in catalogue)
    assert all(item["content_status"] == "original_editorial_practice_content" for item in catalogue)


def test_saved_calibration_artifacts_have_no_calibration_holdout_overlap() -> None:
    root = Path(__file__).resolve().parents[2] / "storage" / "models" / "phoneme_calibration_research_v1"
    config = json.loads((root / "calibration_config.json").read_text(encoding="utf-8"))
    policy = json.loads((root / "evidence_policy.json").read_text(encoding="utf-8"))
    intervals = pd.read_csv(root / "holdout_interval_predictions.csv", dtype={"speaker": str})
    residuals = pd.read_csv(root / "calibration_residuals.csv", dtype={"speaker": str})
    assert set(intervals["speaker"]).isdisjoint(set(residuals["speaker"]))
    assert config["calibration_speakers"] == 25
    assert config["holdout_speakers"] == 125
    assert config["production_activation"] is False
    assert policy["holdout_used_for_policy_selection"] is False


def test_response_example_abstains_and_keeps_general_practice_separate() -> None:
    root = Path(__file__).resolve().parents[2] / "storage" / "models" / "phoneme_calibration_research_v1"
    examples = json.loads((root / "research_response_examples.json").read_text(encoding="utf-8"))
    personal = examples["personalized_research_response"]
    assert personal["assessment_status"] == "NOT_ENOUGH_EVIDENCE"
    assert personal["native_score"] is None
    assert personal["score_range"] is None
    assert personal["weakest_phonemes"] == []
    assert examples["general_practice_response"]["items"]


def test_production_activation_remains_disabled() -> None:
    assert PRODUCTION_ACTIVATION is False
