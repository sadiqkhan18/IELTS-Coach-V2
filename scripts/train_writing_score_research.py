"""Train and evaluate the Phase 05 Writing Task 2 research model.

The script is intentionally disconnected from FastAPI routes, PostgreSQL, Groq,
Ollama, and learner records. It verifies the Phase 01 source fingerprint, removes
only documented invalid/leaking rows, keeps prompt and near-duplicate groups
intact, and writes research artifacts to a new versioned directory.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import RandomForestRegressor
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LinearRegression, Ridge
from sklearn.metrics import cohen_kappa_score, mean_absolute_error, mean_squared_error, r2_score
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.preprocessing import FunctionTransformer
from sklearn.decomposition import TruncatedSVD

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.ml.writing_score_estimation import (  # noqa: E402
    CRITERION_COLUMNS,
    DATASET_LICENSE,
    DATASET_SOURCE_URL,
    MODEL_INPUT_COLUMNS,
    PRODUCTION_ACTIVATION,
    RESEARCH_VERSION,
    SCORE_MAX,
    SCORE_MIN,
    SCORE_STEP,
    TARGET_COLUMN,
    TASK_TYPE,
    build_leakage_groups,
    flatten_text_column,
    make_model_frame,
    normalize_text,
    research_response_policy,
    score_is_half_band,
    sha256_file,
    split_grouped,
    target_leakage_indices,
    validate_dataset_schema,
)
from app.schemas.writing_score_estimation import WritingScoreResearchResponse  # noqa: E402


SEED = 42
LINGUISTIC_COLUMNS = [column for column in MODEL_INPUT_COLUMNS if column != "essay_text"]
EXPECTED_DATASET_SHA256 = "634370b1a7c306bf6154f7294fe0d74f4cc9099243175023da806e2e11614128"


def json_default(value: Any) -> Any:
    if isinstance(value, (np.integer, np.floating)):
        return value.item()
    if isinstance(value, np.ndarray):
        return value.tolist()
    if isinstance(value, Path):
        return str(value)
    raise TypeError(f"cannot serialize {type(value)!r}")


def write_json(path: Path, payload: Any) -> None:
    path.write_text(json.dumps(payload, indent=2, default=json_default) + "\n", encoding="utf-8")


def memory_mb() -> float | None:
    try:
        import psutil

        return round(float(psutil.Process().memory_info().rss / (1024 * 1024)), 2)
    except Exception:
        return None


def dataset_manifest_path() -> Path:
    return ROOT / "docs" / "ML_APPROVED_SCOPE" / "PHASE01_DATASET_AUDIT" / "dataset_audit_manifest.json"


def verify_fingerprint(source: Path) -> dict[str, Any]:
    actual = sha256_file(source)
    phase01 = json.loads(dataset_manifest_path().read_text(encoding="utf-8"))
    expected_manifest = phase01["datasets"]["ielts_writing_task2_essays"]["file"]["sha256"]
    if expected_manifest != EXPECTED_DATASET_SHA256:
        raise ValueError("Phase 01 writing fingerprint constant does not match its manifest")
    if actual != expected_manifest:
        raise ValueError(f"writing parquet fingerprint changed: expected {expected_manifest}, got {actual}")
    return {
        "source_path": str(source),
        "sha256": actual,
        "phase01_manifest_sha256": expected_manifest,
        "phase01_dataset_version": phase01["datasets"]["ielts_writing_task2_essays"].get("dataset_version"),
        "source_url": DATASET_SOURCE_URL,
        "license": DATASET_LICENSE,
        "fingerprint_match": True,
    }


def label_validation(frame: pd.DataFrame) -> dict[str, Any]:
    missing_target = int(frame[TARGET_COLUMN].isna().sum())
    invalid_target = [int(index) for index, value in frame[TARGET_COLUMN].items() if not score_is_half_band(value)]
    criterion_validation: dict[str, Any] = {}
    for column in CRITERION_COLUMNS:
        criterion_validation[column] = {
            "missing": int(frame[column].isna().sum()),
            "invalid_0_to_9_or_half_band": int(sum(not score_is_half_band(value) for value in frame[column])),
            "min": float(frame[column].min()),
            "max": float(frame[column].max()),
        }
    return {
        "target": TARGET_COLUMN,
        "target_missing": missing_target,
        "target_invalid_indices": invalid_target,
        "target_invalid_count": len(invalid_target),
        "target_distribution": {str(key): int(value) for key, value in frame[TARGET_COLUMN].value_counts(dropna=False).sort_index().items()},
        "criterion_fields": list(CRITERION_COLUMNS),
        "criterion_validation": criterion_validation,
        "label_provenance": "publisher-claimed human/expert scores; independent certified examiner provenance was not established",
        "official_ielts_ground_truth_verified": False,
    }


def cleaning_audit(frame: pd.DataFrame, excluded_indices: list[int], zero_indices: list[int], leakage_indices: list[int], invalid_text_indices: list[int]) -> dict[str, Any]:
    normalized_essays = frame["essay_text"].map(normalize_text)
    normalized_questions = frame["question"].map(normalize_text)
    return {
        "original_rows": int(len(frame)),
        "eligible_rows": int(len(frame) - len(excluded_indices)),
        "excluded_rows": int(len(excluded_indices)),
        "exclusion_indices_are_source_row_indices": True,
        "zero_score_rows": {"count": len(zero_indices), "indices": zero_indices, "rule": "overall_band == 0 is outside the valid IELTS 0.0-9.0 half-band scale and source meaning cannot be independently verified; rows are preserved in the original parquet but excluded from research training"},
        "target_leakage_rows": {"count": len(leakage_indices), "indices": leakage_indices, "rule": "essay contains an explicit band/score phrase matching the conservative target-leakage screen; row is excluded rather than treating the phrase as valid essay evidence"},
        "invalid_text_rows": {"count": len(invalid_text_indices), "indices": invalid_text_indices, "rule": "blank essay or question text"},
        "missing_values": {str(key): int(value) for key, value in frame.isna().sum().items()},
        "exact_duplicate_rows": int(frame.astype(str).duplicated(keep=False).sum()),
        "duplicate_essay_id_rows": int(frame["essay_id"].duplicated(keep=False).sum()),
        "normalized_exact_essay_duplicate_rows": int(normalized_essays.duplicated(keep=False).sum()),
        "normalized_exact_question_duplicate_rows": int(normalized_questions.duplicated(keep=False).sum()),
        "feedback_columns_excluded_from_features": ["gpt_advices", "gpt_positive_highlights"],
        "criterion_columns_excluded_from_features": list(CRITERION_COLUMNS),
        "target_column_excluded_from_features": TARGET_COLUMN,
        "author_identifier_available": False,
        "weak_essays_removed_for_length": 0,
        "note": "No otherwise-valid short essay was removed solely for being difficult to predict; the only removals are the documented invalid zero labels, one direct target-leakage phrase, and any blank text rows.",
    }


def numeric_correlation(actual: np.ndarray, predicted: np.ndarray) -> float | None:
    if len(actual) < 2 or np.std(actual) == 0 or np.std(predicted) == 0:
        return None
    return round(float(np.corrcoef(actual, predicted)[0, 1]), 6)


def rank_correlation(actual: np.ndarray, predicted: np.ndarray) -> float | None:
    if len(actual) < 2:
        return None
    actual_rank = pd.Series(actual).rank(method="average").to_numpy(dtype=float)
    predicted_rank = pd.Series(predicted).rank(method="average").to_numpy(dtype=float)
    return numeric_correlation(actual_rank, predicted_rank)


def metrics(actual: pd.Series | np.ndarray, predicted: np.ndarray) -> dict[str, Any]:
    y_true = np.asarray(actual, dtype=float)
    y_pred = np.asarray(predicted, dtype=float)
    clipped = np.clip(y_pred, SCORE_MIN, SCORE_MAX)
    quantized = np.clip(np.round(clipped * 2.0) / 2.0, SCORE_MIN, SCORE_MAX)
    # scikit-learn treats floating-point bands as continuous values. Convert
    # half-band labels to integer units before calculating categorical QWK.
    y_units = np.rint(y_true * 2.0).astype(int)
    quantized_units = np.rint(quantized * 2.0).astype(int)
    labels = np.arange(int(SCORE_MIN * 2), int(SCORE_MAX * 2) + 1)
    try:
        qwk = float(cohen_kappa_score(y_units, quantized_units, labels=labels, weights="quadratic"))
    except ValueError:
        qwk = None
    return {
        "support": int(len(y_true)),
        "mae": round(float(mean_absolute_error(y_true, clipped)), 6),
        "rmse": round(float(mean_squared_error(y_true, clipped) ** 0.5), 6),
        "r2": round(float(r2_score(y_true, clipped)), 6),
        "pearson": numeric_correlation(y_true, clipped),
        "spearman": rank_correlation(y_true, clipped),
        "quadratic_weighted_kappa": round(qwk, 6) if qwk is not None else None,
        "within_0_5": round(float(np.mean(np.abs(y_true - clipped) <= 0.5)), 6),
        "within_1_0": round(float(np.mean(np.abs(y_true - clipped) <= 1.0)), 6),
        "prediction_clipping": "predictions clipped to 0.0-9.0 for reported metrics",
        "agreement_quantization": "predictions rounded to 0.5 increments only for quadratic weighted kappa",
    }


def make_text_preprocessor() -> ColumnTransformer:
    text_union = FeatureUnion(
        [
            (
                "word_tfidf",
                TfidfVectorizer(ngram_range=(1, 2), min_df=2, max_df=0.995, max_features=40_000, sublinear_tf=True, dtype=np.float32),
            ),
            (
                "char_tfidf",
                TfidfVectorizer(analyzer="char", ngram_range=(3, 5), min_df=2, max_features=20_000, sublinear_tf=True, dtype=np.float32),
            ),
        ]
    )
    return ColumnTransformer(
        [
            ("essay_text", Pipeline([("flatten", FunctionTransformer(flatten_text_column, validate=False)), ("tfidf", text_union)]), "essay_text"),
            ("linguistic", Pipeline([("impute", SimpleImputer(strategy="median", add_indicator=True))]), LINGUISTIC_COLUMNS),
        ],
        remainder="drop",
        sparse_threshold=0.3,
    )


def make_svd_preprocessor() -> ColumnTransformer:
    text_svd = Pipeline(
        [
            ("flatten", FunctionTransformer(flatten_text_column, validate=False)),
            ("tfidf", TfidfVectorizer(ngram_range=(1, 2), min_df=2, max_features=35_000, sublinear_tf=True, dtype=np.float32)),
            ("svd", TruncatedSVD(n_components=80, random_state=SEED)),
        ]
    )
    return ColumnTransformer(
        [
            ("essay_text_svd", text_svd, "essay_text"),
            ("linguistic", Pipeline([("impute", SimpleImputer(strategy="median", add_indicator=True))]), LINGUISTIC_COLUMNS),
        ],
        remainder="drop",
        sparse_threshold=0.0,
    )


def make_word_count_preprocessor() -> ColumnTransformer:
    return ColumnTransformer([("word_count", SimpleImputer(strategy="median"), ["word_count"])], remainder="drop")


def candidate_factories() -> dict[str, Callable[[], Pipeline]]:
    return {
        "dummy_mean": lambda: Pipeline([("features", make_word_count_preprocessor()), ("model", DummyRegressor(strategy="mean"))]),
        "dummy_median": lambda: Pipeline([("features", make_word_count_preprocessor()), ("model", DummyRegressor(strategy="median"))]),
        "word_count_linear": lambda: Pipeline([("features", make_word_count_preprocessor()), ("model", LinearRegression())]),
        "tfidf_linear": lambda: Pipeline([("features", make_text_preprocessor()), ("model", Ridge(alpha=1.0, solver="lsqr"))]),
        "tfidf_ridge": lambda: Pipeline([("features", make_text_preprocessor()), ("model", Ridge(alpha=10.0, solver="lsqr"))]),
        "compact_random_forest": lambda: Pipeline([("features", make_svd_preprocessor()), ("model", RandomForestRegressor(n_estimators=120, max_depth=14, min_samples_leaf=2, random_state=SEED, n_jobs=1))]),
    }


def candidate_grid() -> dict[str, list[dict[str, Any]]]:
    return {
        "dummy_mean": [{"model__strategy": "mean"}],
        "dummy_median": [{"model__strategy": "median"}],
        "word_count_linear": [{}],
        "tfidf_linear": [{"model__alpha": alpha} for alpha in (0.5, 1.0, 5.0)],
        "tfidf_ridge": [{"model__alpha": alpha} for alpha in (5.0, 10.0, 25.0, 50.0)],
        "compact_random_forest": [{"model__max_depth": depth, "model__min_samples_leaf": leaf} for depth, leaf in ((10, 2), (14, 2), (None, 2))],
    }


def error_table(predictions: pd.DataFrame, column: str) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for value, group in predictions.groupby(column, dropna=False, sort=True, observed=False):
        row = {"group": str(value), "support": int(len(group)), "mae": round(float(group["absolute_error"].mean()), 6), "mean_error": round(float((group["prediction"] - group[TARGET_COLUMN]).mean()), 6), "within_0_5": round(float((group["absolute_error"] <= 0.5).mean()), 6), "within_1_0": round(float((group["absolute_error"] <= 1.0).mean()), 6)}
        rows.append(row)
    return rows


def evaluate_errors(selected_predictions: pd.DataFrame, word_count_predictions: pd.Series) -> dict[str, Any]:
    predictions = selected_predictions.copy()
    predictions["score_group"] = pd.cut(predictions[TARGET_COLUMN], bins=[-0.01, 4.0, 5.5, 7.0, 9.01], labels=["0.0-4.0", "4.5-5.5", "6.0-7.0", "7.5-9.0"])
    predictions["length_group"] = pd.cut(predictions["word_count"], bins=[0, 250, 300, 350, float("inf")], labels=["<=250", "251-300", "301-350", ">350"])
    predictions["absolute_error"] = np.abs(predictions["prediction"] - predictions[TARGET_COLUMN])
    prompt_summary = predictions.groupby("prompt_hash", dropna=False).agg(support=(TARGET_COLUMN, "size"), mae=("absolute_error", "mean"), mean_error=("prediction", lambda values: float(np.mean(values - predictions.loc[values.index, TARGET_COLUMN])))).reset_index()
    return {
        "score_groups": error_table(predictions, "score_group"),
        "essay_length_groups": error_table(predictions, "length_group"),
        "topics": error_table(predictions, "topic"),
        "unseen_prompt_holdout": {"all_holdout_prompts_unseen_from_training": bool((~predictions["prompt_seen_in_training"]).all()), "prompt_group_count": int(predictions["prompt_hash"].nunique()), "summary": error_table(predictions, "prompt_hash")},
        "length_only_baseline_comparison": {
            "selected_model_holdout_mae": round(float(predictions["absolute_error"].mean()), 6),
            "word_count_baseline_holdout_mae": round(float(np.mean(np.abs(predictions[TARGET_COLUMN].to_numpy() - np.asarray(word_count_predictions)))), 6),
            "selected_model_minus_word_count_mae": round(float(predictions["absolute_error"].mean() - np.mean(np.abs(predictions[TARGET_COLUMN].to_numpy() - np.asarray(word_count_predictions)))), 6),
        },
    }


def artifact_manifest(output: Path, excluded_names: set[str] | None = None) -> dict[str, Any]:
    excluded_names = excluded_names or set()
    files: dict[str, Any] = {}
    for path in sorted(output.iterdir()):
        if path.is_file() and path.name not in excluded_names:
            files[path.name] = {"size_bytes": path.stat().st_size, "sha256": sha256_file(path)}
    return {"phase": "05", "artifact_version": RESEARCH_VERSION, "production_activation": PRODUCTION_ACTIVATION, "files": files}


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path, default=Path(r"C:\Users\ENVY\Downloads\train-00000-of-00001.parquet"))
    parser.add_argument("--output", type=Path, default=ROOT / "storage" / "models" / RESEARCH_VERSION)
    args = parser.parse_args()
    started = time.perf_counter()
    args.output.mkdir(parents=True, exist_ok=True)
    peak_memory = memory_mb()

    fingerprint = verify_fingerprint(args.source)
    source = pd.read_parquet(args.source)
    validate_dataset_schema(source)
    label_report = label_validation(source)
    zero_indices = [int(index) for index, value in source[TARGET_COLUMN].items() if float(value) == 0.0]
    leakage_indices = target_leakage_indices(source)
    invalid_text_indices = [int(index) for index, row in source.iterrows() if not normalize_text(row["essay_text"]) or not normalize_text(row["question"])]
    invalid_target_indices = label_report["target_invalid_indices"]
    excluded_indices = sorted(set(zero_indices) | set(leakage_indices) | set(invalid_text_indices) | set(invalid_target_indices))
    eligible = source.drop(index=excluded_indices).reset_index(drop=True)
    if len(eligible) != 8012:
        raise ValueError(f"unexpected eligible row count after documented exclusions: {len(eligible)}")
    cleaning_report = cleaning_audit(source, excluded_indices, zero_indices, leakage_indices, invalid_text_indices)
    write_json(args.output / "dataset_validation.json", {"fingerprint": fingerprint, "schema": list(source.columns), "rows": int(len(source)), "label_validation": label_report, "cleaning": cleaning_report, "eligible_target_distribution": {str(key): int(value) for key, value in eligible[TARGET_COLUMN].value_counts().sort_index().items()}, "feature_policy": {"model_input_columns": list(MODEL_INPUT_COLUMNS), "question_used_for": "grouping only; not a predictive feature", "topic_used_for": "error analysis only; not a predictive feature", "feedback_used_for": "excluded from model inputs"}})
    write_json(args.output / "zero_score_review.json", {"zero_score_count": len(zero_indices), "zero_score_word_count": {"min": int(source.loc[zero_indices, "essay_text"].map(lambda value: len(str(value).split())).min()), "max": int(source.loc[zero_indices, "essay_text"].map(lambda value: len(str(value).split())).max()), "mean": round(float(source.loc[zero_indices, "essay_text"].map(lambda value: len(str(value).split())).mean()), 6)}, "decision": "exclude", "rationale": "Zero is outside the valid 0.0-9.0 half-band target scale and the local parquet does not provide a source-level explanation or independent examiner record; no replacement labels were invented."})
    write_json(args.output / "label_provenance.json", {"source_url": DATASET_SOURCE_URL, "license": DATASET_LICENSE, "dataset_card_claim": "Writing9 essays with band fields described by the publisher as expert-assigned", "independent_verification": "not established from the parquet or local examiner records", "research_training": "conditionally permitted under the declared CC-BY-4.0 terms with attribution and no official-score claim", "official_ielts_prediction": False})
    peak_memory = max(peak_memory or 0.0, memory_mb() or 0.0) or None

    leakage_groups, leakage_report = build_leakage_groups(eligible)
    train, validation, holdout, split_report = split_grouped(eligible, leakage_groups, seed=SEED)
    split_report["leakage_audit"] = leakage_report
    split_report["source_fingerprint"] = fingerprint["sha256"]
    split_report["split_manifest_note"] = "Only hashes and aggregate counts are stored; raw essays are not exported."
    write_json(args.output / "split_manifest.json", split_report)
    peak_memory = max(peak_memory or 0.0, memory_mb() or 0.0) or None

    x_train, x_validation, x_holdout = make_model_frame(train), make_model_frame(validation), make_model_frame(holdout)
    y_train, y_validation, y_holdout = train[TARGET_COLUMN], validation[TARGET_COLUMN], holdout[TARGET_COLUMN]
    factories = candidate_factories()
    grids = candidate_grid()
    validation_results: dict[str, Any] = {}
    holdout_results: dict[str, Any] = {}
    selected_pipelines: dict[str, Pipeline] = {}
    tuning_rows: list[dict[str, Any]] = []
    selected_name: str | None = None
    selected_pipeline: Pipeline | None = None
    selected_validation_key: tuple[float, float] | None = None
    for name, factory in factories.items():
        best_pipeline: Pipeline | None = None
        best_params: dict[str, Any] = {}
        best_validation: dict[str, Any] | None = None
        for parameters in grids[name]:
            pipeline = factory()
            if parameters:
                pipeline.set_params(**parameters)
            pipeline.fit(x_train, y_train)
            validation_prediction = pipeline.predict(x_validation)
            validation_metric = metrics(y_validation, validation_prediction)
            tuning_rows.append({"model": name, "parameters": parameters, **validation_metric})
            key = (float(validation_metric["mae"]), float(validation_metric["rmse"]))
            if best_validation is None or key < (float(best_validation["mae"]), float(best_validation["rmse"])):
                best_pipeline, best_params, best_validation = pipeline, parameters, validation_metric
            peak_memory = max(peak_memory or 0.0, memory_mb() or 0.0) or None
        if best_pipeline is None or best_validation is None:
            raise RuntimeError(f"no candidate pipeline was fitted for {name}")
        selected_pipelines[name] = best_pipeline
        holdout_prediction = best_pipeline.predict(x_holdout)
        validation_results[name] = {"best_parameters": best_params, "metrics": best_validation}
        holdout_results[name] = {"metrics": metrics(y_holdout, holdout_prediction)}
        candidate_key = (float(best_validation["mae"]), float(best_validation["rmse"]))
        if selected_validation_key is None or candidate_key < selected_validation_key:
            selected_name, selected_pipeline, selected_validation_key = name, best_pipeline, candidate_key

    if selected_pipeline is None or selected_name is None:
        raise RuntimeError("selected research model is missing")
    selected_holdout_prediction = np.asarray(selected_pipeline.predict(x_holdout), dtype=float)
    word_count_prediction = np.asarray(selected_pipelines["word_count_linear"].predict(x_holdout), dtype=float)
    holdout_prompt_hash = holdout["question"].map(lambda value: hashlib.sha256(normalize_text(value).encode("utf-8")).hexdigest()[:16])
    training_prompt_hashes = set(train["question"].map(lambda value: hashlib.sha256(normalize_text(value).encode("utf-8")).hexdigest()[:16]))
    holdout_predictions = pd.DataFrame({"essay_id": holdout["essay_id"].to_numpy(), "topic": holdout["topic"].to_numpy(), "prompt_hash": holdout_prompt_hash.to_numpy(), "prompt_seen_in_training": holdout_prompt_hash.map(lambda value: value in training_prompt_hashes).to_numpy(), TARGET_COLUMN: y_holdout.to_numpy(dtype=float), "prediction": np.clip(selected_holdout_prediction, SCORE_MIN, SCORE_MAX), "word_count": x_holdout["word_count"].to_numpy(dtype=float)})
    holdout_predictions.to_csv(args.output / "holdout_predictions.csv", index=False)
    error_report = evaluate_errors(holdout_predictions, word_count_prediction)
    write_json(args.output / "error_analysis.json", error_report)
    comparison_rows: list[dict[str, Any]] = []
    for name in factories:
        comparison_rows.append({"model": name, "validation_mae": validation_results[name]["metrics"]["mae"], "validation_rmse": validation_results[name]["metrics"]["rmse"], "validation_r2": validation_results[name]["metrics"]["r2"], "validation_spearman": validation_results[name]["metrics"]["spearman"], "holdout_mae": holdout_results[name]["metrics"]["mae"], "holdout_rmse": holdout_results[name]["metrics"]["rmse"], "holdout_r2": holdout_results[name]["metrics"]["r2"], "holdout_spearman": holdout_results[name]["metrics"]["spearman"], "holdout_qwk": holdout_results[name]["metrics"]["quadratic_weighted_kappa"], "holdout_within_0_5": holdout_results[name]["metrics"]["within_0_5"], "holdout_within_1_0": holdout_results[name]["metrics"]["within_1_0"], "selected": name == selected_name})
    pd.DataFrame(comparison_rows).to_csv(args.output / "model_comparison.csv", index=False)
    pd.DataFrame(tuning_rows).to_json(args.output / "validation_tuning.json", orient="records", indent=2)

    joblib.dump(selected_pipeline, args.output / "selected_model.joblib", compress=3)
    policy = research_response_policy()
    blocked_response = WritingScoreResearchResponse(assessment_status="NOT_ENOUGH_EVIDENCE", estimated_writing_score=None, model_version=RESEARCH_VERSION, dataset_label_source=policy["label_provenance"], validation_status="CONDITIONAL_RESEARCH_ONLY", uncertainty_status="NOT_VALIDATED", limitations=policy["limitations"])
    unsupported_response = WritingScoreResearchResponse(assessment_status="UNSUPPORTED", estimated_writing_score=None, model_version=RESEARCH_VERSION, dataset_label_source=policy["label_provenance"], validation_status="CONDITIONAL_RESEARCH_ONLY", uncertainty_status="NOT_ENOUGH_EVIDENCE", limitations=["Only Writing Task 2 is supported.", *policy["limitations"]])
    write_json(args.output / "research_response_examples.json", {"personalized_default": blocked_response.model_dump(mode="json"), "unsupported_task": unsupported_response.model_dump(mode="json"), "policy": policy})
    write_json(args.output / "feature_schema.json", {"input_columns": list(MODEL_INPUT_COLUMNS), "text_features": {"word_tfidf": {"ngram_range": [1, 2], "min_df": 2, "max_features": 40_000}, "character_tfidf": {"ngram_range": [3, 5], "min_df": 2, "max_features": 20_000}}, "linguistic_features": LINGUISTIC_COLUMNS, "question_is_feature": False, "feedback_is_feature": False, "criterion_scores_are_features": False, "target": TARGET_COLUMN})
    write_json(args.output / "model_config.json", {"model_version": RESEARCH_VERSION, "selected_model": selected_name, "task_type": TASK_TYPE, "target": TARGET_COLUMN, "score_scale": "0.0-9.0 publisher-labelled overall_band in 0.5 increments", "selection_rule": "lowest validation MAE, then lowest validation RMSE; holdout not used for selection", "candidate_models": list(factories), "production_activation": PRODUCTION_ACTIVATION, "research_only": True})
    evaluation_report = {"phase": "05", "model_version": RESEARCH_VERSION, "source": fingerprint, "original_rows": int(len(source)), "eligible_rows": int(len(eligible)), "excluded_rows": int(len(excluded_indices)), "target": TARGET_COLUMN, "task_type": TASK_TYPE, "label_provenance": label_report["label_provenance"], "training_rows": int(len(train)), "validation_rows": int(len(validation)), "holdout_rows": int(len(holdout)), "split": split_report, "selected_model": selected_name, "validation_results": validation_results, "holdout_results": holdout_results, "error_analysis": error_report, "uncertainty": {"status": "NOT_VALIDATED", "reason": "No independent calibration partition was reserved in this phase; no arbitrary intervals or confidence percentages are returned."}, "training_duration_seconds": round(time.perf_counter() - started, 3), "peak_process_memory_mb": peak_memory, "library_versions": {"numpy": np.__version__, "pandas": pd.__version__, "scikit_learn": __import__("sklearn").__version__, "joblib": joblib.__version__}, "production_activation": PRODUCTION_ACTIVATION, "research_only": True, "limitations": policy["limitations"]}
    write_json(args.output / "evaluation_report.json", evaluation_report)
    write_json(args.output / "artifact_manifest.json", artifact_manifest(args.output, {"artifact_manifest.json"}))
    print(json.dumps({"artifact_directory": str(args.output), "original_rows": len(source), "eligible_rows": len(eligible), "excluded_rows": len(excluded_indices), "split": split_report["rows"], "selected_model": selected_name, "holdout_metrics": holdout_results[selected_name]["metrics"], "training_duration_seconds": evaluation_report["training_duration_seconds"], "peak_process_memory_mb": peak_memory, "production_activation": False}, indent=2, default=json_default))


if __name__ == "__main__":
    main()
