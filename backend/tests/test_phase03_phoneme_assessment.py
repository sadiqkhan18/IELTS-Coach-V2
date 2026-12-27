"""Regression contracts for the Phase 03 research-only phoneme slice."""

from pathlib import Path
import sys

import pandas as pd
import pytest

from app.ml.phoneme_assessment import (
    PRODUCTION_ACTIVATION,
    canonical_phone,
    flatten_phone_annotations,
    regression_metrics,
    speaker_disjoint_partition,
    validate_boundary,
    validate_feature_target_separation,
    validate_native_score,
)

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from scripts.train_speechocean762_phoneme_assessment import write_weakest  # noqa: E402


def test_source_phone_labels_are_canonicalized_only_for_grouping() -> None:
    assert canonical_phone("[IY1]") == "IY"
    assert canonical_phone("{TH}") == "TH"
    assert canonical_phone("'AA0',") == "AA"


def test_annotation_matching_requires_phone_and_score_lists() -> None:
    assert flatten_phone_annotations([{"phones": ["TH", "IY0"], "phones-accuracy": [1.2, 2.0]}]) == [("TH", 1.2), ("IY0", 2.0)]
    with pytest.raises(ValueError, match="different lengths"):
        flatten_phone_annotations([{"phones": ["TH"], "phones-accuracy": []}])


def test_native_score_scale_is_not_an_ielts_scale() -> None:
    assert all(validate_native_score(value) for value in (0.0, 0.2, 1.0, 2.0))
    assert not validate_native_score(2.1)
    assert not validate_native_score(1.1)


def test_invalid_alignment_boundaries_are_rejected_without_repair() -> None:
    assert validate_boundary(0.1, 0.4, 1.0) == (True, None)
    assert validate_boundary(0.4, 0.1, 1.0)[0] is False
    assert validate_boundary(-0.1, 0.4, 1.0)[0] is False
    assert validate_boundary(0.1, 0.101, 1.0)[1] == "excessively_short_segment"
    assert validate_boundary(0.1, 1.2, 1.0)[0] is False


def test_speaker_disjoint_split_has_train_validation_calibration_and_holdout() -> None:
    rows = [{"utterance": f"u{index}", "speaker": f"s{index % 5}" if index < 10 else f"test{index % 5}", "partition": "train" if index < 10 else "test"} for index in range(15)]
    assignments = speaker_disjoint_partition(rows, seed=42)
    by_partition = {name: {row["speaker"] for row in rows if assignments[row["utterance"]] == name} for name in ("train", "validation", "calibration", "holdout")}
    assert set(by_partition) == {"train", "validation", "calibration", "holdout"}
    assert by_partition["holdout"] == {"test0", "test1", "test2", "test3", "test4"}
    assert not (by_partition["train"] & by_partition["validation"])
    assert not (by_partition["train"] & by_partition["calibration"])
    assert not (by_partition["validation"] & by_partition["calibration"])


def test_feature_target_separation_rejects_target_and_identity_columns() -> None:
    validate_feature_target_separation(["duration_seconds", "wav2vec2_000"])
    with pytest.raises(ValueError, match="forbidden feature columns"):
        validate_feature_target_separation(["duration_seconds", "native_phone_accuracy"])
    with pytest.raises(ValueError, match="forbidden feature columns"):
        validate_feature_target_separation(["speaker", "duration_seconds"])


def test_constant_metric_correlations_are_not_fabricated() -> None:
    metrics = regression_metrics([1.0, 1.0, 1.0], [1.0, 1.2, 0.8])
    assert metrics["pearson"] is None
    assert metrics["spearman"] is None


def test_weakest_output_labels_missing_and_weak_evidence(tmp_path: Path) -> None:
    frame = pd.DataFrame([{"phone_base": "AA", "predicted_score": 1.0}, {"phone_base": "AA", "predicted_score": 1.1}])
    output = tmp_path / "weakest.json"
    rows = write_weakest(output, ["AA", "TH"], frame)
    by_phone = {row["phoneme"]: row for row in rows}
    assert by_phone["AA"]["predicted_score"] is None
    assert by_phone["AA"]["evidence_status"] == "insufficient"
    assert by_phone["TH"]["display"] == "Not enough evidence"
    assert by_phone["TH"]["evidence_status"] == "not_observed"


def test_production_activation_remains_disabled() -> None:
    assert PRODUCTION_ACTIVATION is False


def test_saved_artifact_schema_is_versioned_and_research_only() -> None:
    root = Path(__file__).resolve().parents[2] / "storage" / "models" / "phoneme_assessment_research_v1"
    import json

    report = json.loads((root / "evaluation_report.json").read_text(encoding="utf-8"))
    manifest = json.loads((root / "artifact_manifest.json").read_text(encoding="utf-8"))
    assert report["target"]["column"] == "native_phone_accuracy"
    assert report["production_activation"] is False
    assert report["model_sha256"]
    assert manifest["production_activation"] is False
    assert "models\\selected_model.joblib" in manifest["files"]
