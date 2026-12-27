from __future__ import annotations

import json
from pathlib import Path

import pandas as pd
import pytest

from app.ml.writing_score_estimation import (
    EXPECTED_COLUMNS,
    PRODUCTION_ACTIVATION,
    build_leakage_groups,
    make_model_frame,
    score_is_half_band,
    split_grouped,
    target_leakage_indices,
    validate_dataset_schema,
    validate_inference_input,
)
from app.schemas.writing_score_estimation import WritingScoreResearchResponse


SOURCE = Path(r"C:\Users\ENVY\Downloads\train-00000-of-00001.parquet")
ARTIFACTS = Path("storage/models/writing_score_research_v1")


def test_phase05_source_schema_and_fingerprint_match_phase01_manifest() -> None:
    if not SOURCE.exists():
        pytest.skip("local Phase 01 writing parquet is unavailable")
    frame = pd.read_parquet(SOURCE)
    validate_dataset_schema(frame)
    assert tuple(frame.columns) == EXPECTED_COLUMNS
    manifest = json.loads(Path("docs/ML_APPROVED_SCOPE/PHASE01_DATASET_AUDIT/dataset_audit_manifest.json").read_text(encoding="utf-8"))
    assert len(frame) == manifest["datasets"]["ielts_writing_task2_essays"]["rows"]


def test_zero_and_invalid_score_rules_do_not_invent_labels() -> None:
    assert bool(score_is_half_band(0.0)) is True  # the training script applies the separate documented zero exclusion
    assert bool(score_is_half_band(6.5)) is True
    assert bool(score_is_half_band(6.25)) is False
    assert bool(score_is_half_band(10.0)) is False


def test_target_leakage_screen_detects_explicit_score_phrase() -> None:
    frame = pd.DataFrame({"essay_text": ["This essay received Score 5 in an example.", "No target phrase is present."]})
    assert target_leakage_indices(frame) == [0]


def test_prompt_and_near_duplicate_groups_are_disjoint_after_split() -> None:
    rows = []
    for index in range(36):
        rows.append(
            {
                "essay_id": f"essay-{index}",
                "topic": "Topic",
                "question": f"Question {index}",
                "essay_text": f"Unique essay {index} with a distinct argument and evidence word {index}.",
                "gpt_advices": [],
                "gpt_positive_highlights": [],
                "overall_band": 5.0 + (index % 5) * 0.5,
                "task_achievement_band": 5.0,
                "coherence_cohesion_band": 5.0,
                "lexical_resource_band": 5,
                "grammatical_range_band": 5,
            }
        )
    frame = pd.DataFrame(rows)
    groups, audit = build_leakage_groups(frame)
    train, validation, holdout, metadata = split_grouped(frame, groups)
    assert audit["author_identifier_available"] is False
    assert metadata["group_overlap_count"] == 0
    assert metadata["prompt_overlap_count"] == 0
    assert set(train.essay_id).isdisjoint(validation.essay_id)
    assert set(train.essay_id).isdisjoint(holdout.essay_id)


def test_text_preprocessing_is_fit_only_on_training_rows() -> None:
    from scripts.train_writing_score_research import make_text_preprocessor

    train = pd.DataFrame({"essay_text": ["alpha shared one", "alpha shared two", "alpha shared three", "alpha shared four", "alpha shared five", "different vocabulary six"], "word_count": [3] * 6, "sentence_count": [1] * 6, "paragraph_count": [1] * 6, "avg_sentence_words": [3] * 6, "avg_word_length": [5] * 6, "unique_word_ratio": [1] * 6, "comma_rate": [0] * 6, "punctuation_rate": [0] * 6, "repetition_rate": [0] * 6})
    holdout = pd.DataFrame({"essay_text": ["holdout_only_token"], "word_count": [1], "sentence_count": [1], "paragraph_count": [1], "avg_sentence_words": [1], "avg_word_length": [17], "unique_word_ratio": [1], "comma_rate": [0], "punctuation_rate": [0], "repetition_rate": [0]})
    pipeline = make_text_preprocessor()
    pipeline.fit(train)
    vocabulary = pipeline.named_transformers_["essay_text"].named_steps["tfidf"].transformer_list[0][1].vocabulary_
    assert "holdout_only_token" not in vocabulary
    assert len(pipeline.transform(holdout)) == 1


def test_invalid_inference_inputs_are_not_scored() -> None:
    assert validate_inference_input("task1", "long essay") == (False, "UNSUPPORTED_TASK_TYPE")
    assert validate_inference_input("task2", "") == (False, "EMPTY_ESSAY")
    assert validate_inference_input("task2", "too short") == (False, "INSUFFICIENT_ESSAY_TEXT")
    assert validate_inference_input("task2", "word " * 30, model_available=False) == (False, "MODEL_ARTIFACT_UNAVAILABLE")


def test_research_contract_rejects_fabricated_non_available_score() -> None:
    with pytest.raises(ValueError):
        WritingScoreResearchResponse(
            assessment_status="NOT_ENOUGH_EVIDENCE",
            estimated_writing_score=6.0,
            model_version="writing_score_research_v1",
            dataset_label_source="publisher-claimed; not independently verified",
            validation_status="CONDITIONAL_RESEARCH_ONLY",
            uncertainty_status="NOT_VALIDATED",
        )


def test_saved_artifact_is_compatible_and_remains_inactive() -> None:
    assert PRODUCTION_ACTIVATION is False
    if not ARTIFACTS.exists():
        pytest.skip("Phase 05 local artifacts are unavailable")
    report = json.loads((ARTIFACTS / "evaluation_report.json").read_text(encoding="utf-8"))
    config = json.loads((ARTIFACTS / "model_config.json").read_text(encoding="utf-8"))
    response = json.loads((ARTIFACTS / "research_response_examples.json").read_text(encoding="utf-8"))
    assert report["production_activation"] is False
    assert config["target"] == "overall_band"
    assert config["task_type"] == "task2"
    assert response["personalized_default"]["assessment_status"] == "NOT_ENOUGH_EVIDENCE"
    assert response["personalized_default"]["estimated_writing_score"] is None
