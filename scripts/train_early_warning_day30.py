"""Train and evaluate the Phase 02 OULAD early-warning research models.

The primary model uses only the approved activity features from the strict
`event_date < 30` candidate. The holdout is never used for tuning, calibration,
threshold selection, or preprocessing fitting. Artifacts are written to a new
research-only directory and are not connected to application routes.
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import psutil
from sklearn.calibration import CalibratedClassifierCV, calibration_curve
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.inspection import permutation_importance
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    average_precision_score,
    roc_auc_score,
)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.impute import SimpleImputer
from sklearn.tree import DecisionTreeClassifier, plot_tree

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
from app.ml.early_warning import FEATURE_COLUMNS, TARGET_COLUMN, validate_model_inputs, split_chronologically_student_disjoint  # noqa: E402


SEED = 42


def memory_mb() -> float:
    return round(psutil.Process().memory_info().rss / (1024 * 1024), 2)


def make_pipeline(estimator: Any) -> Pipeline:
    preprocess = ColumnTransformer(
        transformers=[
            ("activity", Pipeline([("imputer", SimpleImputer(strategy="median", add_indicator=True)), ("scale", StandardScaler())]), list(FEATURE_COLUMNS)),
        ],
        remainder="drop",
    )
    return Pipeline([("preprocess", preprocess), ("model", estimator)])


def safe_auc(function: Any, y_true: pd.Series, values: np.ndarray) -> float | None:
    try:
        return round(float(function(y_true, values)), 6)
    except ValueError:
        return None


def metric_row(y_true: pd.Series, prediction: np.ndarray, probability: np.ndarray) -> dict[str, Any]:
    tn, fp, fn, tp = confusion_matrix(y_true, prediction, labels=[0, 1]).ravel()
    return {
        "support": int(len(y_true)),
        "positive_support": int(y_true.sum()),
        "accuracy": round(float(accuracy_score(y_true, prediction)), 6),
        "balanced_accuracy": round(float(balanced_accuracy_score(y_true, prediction)), 6),
        "precision": round(float(precision_score(y_true, prediction, zero_division=0)), 6),
        "recall": round(float(recall_score(y_true, prediction, zero_division=0)), 6),
        "f1": round(float(f1_score(y_true, prediction, zero_division=0)), 6),
        "macro_f1": round(float(f1_score(y_true, prediction, average="macro", zero_division=0)), 6),
        "roc_auc": safe_auc(roc_auc_score, y_true, probability),
        "pr_auc": safe_auc(average_precision_score, y_true, probability),
        "brier_score": round(float(brier_score_loss(y_true, probability)), 6),
        "confusion_matrix": [[int(tn), int(fp)], [int(fn), int(tp)]],
        "false_positive_rate": round(float(fp / (fp + tn)) if (fp + tn) else 0.0, 6),
        "false_negative_rate": round(float(fn / (fn + tp)) if (fn + tp) else 0.0, 6),
    }


def choose_threshold(y_true: pd.Series, probability: np.ndarray) -> dict[str, Any]:
    precision, recall, thresholds = precision_recall_curve(y_true, probability)
    if len(thresholds) == 0:
        return {"threshold": 0.5, "selection": "fallback_0.5_no_validation_thresholds"}
    f1_values = (2 * precision[:-1] * recall[:-1]) / np.maximum(precision[:-1] + recall[:-1], 1e-12)
    best = np.flatnonzero(np.isclose(f1_values, f1_values.max()))
    # A tie is resolved toward higher recall, then toward the higher threshold
    # to reduce unnecessary alerts while keeping the rule validation-derived.
    best_index = sorted(best.tolist(), key=lambda index: (recall[index], thresholds[index]), reverse=True)[0]
    return {
        "threshold": round(float(thresholds[best_index]), 8),
        "validation_precision": round(float(precision[best_index]), 6),
        "validation_recall": round(float(recall[best_index]), 6),
        "validation_f1": round(float(f1_values[best_index]), 6),
        "selection": "maximum validation positive-class F1; ties prefer recall then higher threshold",
    }


def evidence_and_action(row: pd.Series, train_medians: pd.Series) -> tuple[str, str]:
    evidence: list[str] = []
    if float(row["active_learning_days"]) <= float(train_medians["active_learning_days"]):
        evidence.append("lower observed active-day count than the training median")
    if float(row["recent_14d_clicks"]) <= float(train_medians["recent_14d_clicks"]):
        evidence.append("lower observed recent-14-day activity than the training median")
    if float(row["days_inactive_before_cutoff"]) >= float(train_medians["days_inactive_before_cutoff"]):
        evidence.append("longer observed inactivity before the cutoff than the training median")
    if not evidence:
        evidence.append("model probability exceeded the validation-selected threshold; no causal explanation inferred")
    if "inactivity" in " ".join(evidence):
        action = "Resume regular learning activity and review missed practice opportunities."
    elif "recent-14-day" in " ".join(evidence):
        action = "Complete a short practice session and review recent assessment mistakes."
    else:
        action = "Arrange additional learning support and review the next useful practice activity."
    return "; ".join(evidence), action


def save_feature_outputs(models: dict[str, Pipeline], selected_name: str, x_validation: pd.DataFrame, y_validation: pd.Series, output: Path, best_pipeline: Pipeline) -> None:
    feature_names = list(FEATURE_COLUMNS)
    selected_model = best_pipeline.named_steps["model"]
    preprocess = best_pipeline.named_steps["preprocess"]
    transformed_names = list(preprocess.get_feature_names_out())
    if hasattr(selected_model, "coef_"):
        coefficients = np.asarray(selected_model.coef_).reshape(-1)
        pd.DataFrame({"feature": transformed_names, "coefficient": coefficients}).sort_values("coefficient", key=lambda series: series.abs(), ascending=False).to_csv(output / "selected_logistic_coefficients.csv", index=False)
    if hasattr(selected_model, "feature_importances_"):
        pd.DataFrame({"feature": transformed_names, "importance": selected_model.feature_importances_}).sort_values("importance", ascending=False).to_csv(output / "selected_tree_feature_importance.csv", index=False)
    for name, pipeline in models.items():
        model = pipeline.named_steps["model"]
        if name == "logistic_regression" and hasattr(model, "coef_"):
            pd.DataFrame({"feature": list(pipeline.named_steps["preprocess"].get_feature_names_out()), "coefficient": np.asarray(model.coef_).reshape(-1)}).sort_values("coefficient", key=lambda series: series.abs(), ascending=False).to_csv(output / "logistic_regression_coefficients.csv", index=False)
        if name == "random_forest_classifier" and hasattr(model, "feature_importances_"):
            pd.DataFrame({"feature": list(pipeline.named_steps["preprocess"].get_feature_names_out()), "importance": model.feature_importances_}).sort_values("importance", ascending=False).to_csv(output / "random_forest_feature_importance.csv", index=False)
        if name == "decision_tree_classifier":
            plt.figure(figsize=(22, 12))
            plot_tree(model, max_depth=3, feature_names=list(pipeline.named_steps["preprocess"].get_feature_names_out()), class_names=["not_at_risk", "at_risk"], filled=True, impurity=False, proportion=True, fontsize=7)
            plt.tight_layout()
            plt.savefig(output / "decision_tree_topology.png", dpi=140)
            plt.close()
    permutation = permutation_importance(best_pipeline, x_validation, y_validation, scoring="f1", n_repeats=5, random_state=SEED, n_jobs=1)
    pd.DataFrame({"feature": feature_names, "mean_importance": permutation.importances_mean, "std_importance": permutation.importances_std}).sort_values("mean_importance", ascending=False).to_csv(output / "validation_permutation_importance.csv", index=False)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--candidate", type=Path, default=ROOT / "datasets" / "research" / "oulad" / "approved_scope" / "oulad_early_warning_day30.parquet")
    parser.add_argument("--output", type=Path, default=ROOT / "storage" / "models" / "early_warning_research_v1")
    args = parser.parse_args()
    started = time.perf_counter()
    args.output.mkdir(parents=True, exist_ok=True)
    candidate = pd.read_parquet(args.candidate)
    validate_model_inputs(candidate[list(FEATURE_COLUMNS)])
    if TARGET_COLUMN not in candidate.columns or not set(candidate[TARGET_COLUMN].unique()).issubset({0, 1}):
        raise ValueError("candidate target is missing or outside the binary at-risk definition")
    train, validation, holdout, split_meta = split_chronologically_student_disjoint(candidate)
    x_train, y_train = train[list(FEATURE_COLUMNS)], train[TARGET_COLUMN]
    x_validation, y_validation = validation[list(FEATURE_COLUMNS)], validation[TARGET_COLUMN]
    x_holdout, y_holdout = holdout[list(FEATURE_COLUMNS)], holdout[TARGET_COLUMN]
    if min(len(train), len(validation), len(holdout)) == 0:
        raise ValueError("a chronological partition is empty")
    models: dict[str, Pipeline] = {}
    validation_results: dict[str, Any] = {}
    holdout_results: dict[str, Any] = {}
    tuning: dict[str, Any] = {}
    model_specs: dict[str, tuple[Any, list[dict[str, Any]]]] = {
        "dummy_classifier": (DummyClassifier(strategy="most_frequent"), [{}]),
        "logistic_regression": (LogisticRegression(max_iter=2000, random_state=SEED), [{"model__C": value, "model__class_weight": weight} for value in (0.1, 1.0, 10.0) for weight in (None, "balanced")]),
        "decision_tree_classifier": (DecisionTreeClassifier(random_state=SEED), [{"model__max_depth": depth, "model__min_samples_leaf": leaf, "model__class_weight": weight} for depth in (3, 6, 10) for leaf in (1, 5) for weight in (None, "balanced")]),
        "random_forest_classifier": (RandomForestClassifier(n_estimators=150, random_state=SEED, n_jobs=1), [{"model__max_depth": depth, "model__min_samples_leaf": leaf, "model__class_weight": weight} for depth in (6, None) for leaf in (1, 5) for weight in (None, "balanced")]),
    }
    peak_memory = memory_mb()
    for name, (estimator, parameter_grid) in model_specs.items():
        best_pipeline: Pipeline | None = None
        best_params: dict[str, Any] = {}
        best_score = -1.0
        tuning_rows: list[dict[str, Any]] = []
        for params in parameter_grid:
            pipeline = make_pipeline(estimator.__class__(**estimator.get_params()))
            if params:
                pipeline.set_params(**params)
            pipeline.fit(x_train, y_train)
            validation_probability = pipeline.predict_proba(x_validation)[:, 1]
            validation_prediction = (validation_probability >= 0.5).astype(int)
            metrics = metric_row(y_validation, validation_prediction, validation_probability)
            tuning_rows.append({"params": params, **metrics})
            score = metrics["f1"]
            if score > best_score:
                best_score, best_pipeline, best_params = score, pipeline, params
            peak_memory = max(peak_memory, memory_mb())
        if best_pipeline is None:
            raise RuntimeError(f"no pipeline selected for {name}")
        models[name] = best_pipeline
        joblib.dump(best_pipeline, args.output / f"{name}.joblib")
        validation_probability = best_pipeline.predict_proba(x_validation)[:, 1]
        holdout_probability = best_pipeline.predict_proba(x_holdout)[:, 1]
        validation_results[name] = {"best_params": best_params, "selection_f1_at_0_5": best_score, "metrics_at_0_5": metric_row(y_validation, (validation_probability >= 0.5).astype(int), validation_probability), "tuning_rows": tuning_rows}
        holdout_results[name] = {"metrics_at_0_5": metric_row(y_holdout, (holdout_probability >= 0.5).astype(int), holdout_probability)}
    selected_name = max(validation_results, key=lambda name: (validation_results[name]["metrics_at_0_5"]["f1"], validation_results[name]["metrics_at_0_5"]["recall"], validation_results[name]["metrics_at_0_5"]["precision"]))
    selected_pipeline = models[selected_name]
    calibrated = CalibratedClassifierCV(estimator=selected_pipeline, method="sigmoid", cv=3, n_jobs=1)
    calibrated.fit(x_train, y_train)
    joblib.dump(calibrated, args.output / "selected_calibrated_model.joblib")
    validation_calibrated_probability = calibrated.predict_proba(x_validation)[:, 1]
    holdout_calibrated_probability = calibrated.predict_proba(x_holdout)[:, 1]
    threshold = choose_threshold(y_validation, validation_calibrated_probability)
    selected_validation_prediction = (validation_calibrated_probability >= threshold["threshold"]).astype(int)
    selected_holdout_prediction = (holdout_calibrated_probability >= threshold["threshold"]).astype(int)
    calibrated_results = {
        "selected_model": selected_name,
        "threshold": threshold,
        "validation": metric_row(y_validation, selected_validation_prediction, validation_calibrated_probability),
        "holdout": metric_row(y_holdout, selected_holdout_prediction, holdout_calibrated_probability),
        "calibration": {"method": "sigmoid CalibratedClassifierCV fitted on training partition only", "validation_brier": round(float(brier_score_loss(y_validation, validation_calibrated_probability)), 6), "holdout_brier": round(float(brier_score_loss(y_holdout, holdout_calibrated_probability)), 6)},
    }
    train_medians = x_train.median(numeric_only=True)
    warning_rows: list[dict[str, Any]] = []
    for index, row in holdout.iterrows():
        probability = float(holdout_calibrated_probability[list(holdout.index).index(index)])
        is_warning = int(probability >= threshold["threshold"])
        evidence, action = evidence_and_action(row, train_medians)
        warning_rows.append({"student_group": row["student_group"], "prediction_cutoff_day": 30, "code_presentation": row["code_presentation"], "warning": is_warning, "warning_category": "early_warning" if is_warning else "no_current_warning", "calibrated_probability": round(probability, 8), "available_activity_evidence": evidence, "suggested_support_action": action, "actual_at_risk_for_research_evaluation_only": int(row[TARGET_COLUMN])})
    warning_frame = pd.DataFrame(warning_rows)
    warning_frame.to_csv(args.output / "early_warning_holdout_list.csv", index=False)
    warning_only = warning_frame[warning_frame["warning"] == 1]
    warning_stats = {"eligible_holdout_rows": int(len(warning_frame)), "warning_rows": int(len(warning_only)), "warning_rate": round(float(len(warning_only) / len(warning_frame)), 6), "actual_at_risk_in_warning_rows": int(warning_only["actual_at_risk_for_research_evaluation_only"].sum()), "research_only_warning_outcome_distribution": {str(key): int(value) for key, value in warning_only["actual_at_risk_for_research_evaluation_only"].value_counts().sort_index().items()}, "false_positive_rows": int(((warning_frame["warning"] == 1) & (warning_frame["actual_at_risk_for_research_evaluation_only"] == 0)).sum()), "false_negative_rows": int(((warning_frame["warning"] == 0) & (warning_frame["actual_at_risk_for_research_evaluation_only"] == 1)).sum())}
    save_feature_outputs(models, selected_name, x_validation, y_validation, args.output, selected_pipeline)
    validation_prob_true, validation_prob_pred = calibration_curve(y_validation, validation_calibrated_probability, n_bins=5, strategy="quantile")
    holdout_prob_true, holdout_prob_pred = calibration_curve(y_holdout, holdout_calibrated_probability, n_bins=5, strategy="quantile")
    plt.figure(figsize=(7, 6)); plt.plot([0, 1], [0, 1], "--", label="perfect calibration"); plt.plot(validation_prob_pred, validation_prob_true, "o-", label="validation"); plt.plot(holdout_prob_pred, holdout_prob_true, "s-", label="holdout"); plt.xlabel("Mean predicted probability"); plt.ylabel("Observed at-risk frequency"); plt.legend(); plt.tight_layout(); plt.savefig(args.output / "calibration_reliability_curve.png", dpi=160); plt.close()
    validation_precision, validation_recall, _ = precision_recall_curve(y_validation, validation_calibrated_probability)
    holdout_precision, holdout_recall, _ = precision_recall_curve(y_holdout, holdout_calibrated_probability)
    plt.figure(figsize=(7, 6)); plt.plot(validation_recall, validation_precision, label="validation"); plt.plot(holdout_recall, holdout_precision, label="holdout"); plt.xlabel("Recall"); plt.ylabel("Precision"); plt.legend(); plt.tight_layout(); plt.savefig(args.output / "precision_recall_curve.png", dpi=160); plt.close()
    metadata_path = args.candidate.with_suffix(".json")
    candidate_metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
    result = {"phase": "02", "dataset": "OULAD", "candidate_path": str(args.candidate), "candidate_sha256": candidate_metadata["candidate_sha256"], "feature_columns": list(FEATURE_COLUMNS), "target": candidate_metadata["target"], "cutoff": candidate_metadata["cutoff"], "split": split_meta, "selected_model": selected_name, "model_selection": "validation positive-class F1 at probability 0.5; ties prefer recall then precision", "validation_results": validation_results, "holdout_results_at_0_5": holdout_results, "selected_calibrated_results": calibrated_results, "warning_list_statistics": warning_stats, "training_duration_seconds": round(time.perf_counter() - started, 3), "peak_process_memory_mb": peak_memory, "library_versions": {"numpy": np.__version__, "pandas": pd.__version__, "scikit_learn": __import__("sklearn").__version__, "joblib": joblib.__version__}, "production_activation": False, "research_only": True, "limitations": ["OULAD outcomes are not IELTS outcomes.", "Primary features are activity-only because score availability timestamps are absent.", "Holdout is one later OULAD presentation and does not establish transfer to IELTS-Coach learners.", "Warning evidence is correlational and must not drive penalties or consequential decisions.", "The research list uses pseudonymous identifiers and is not a learner-facing product list."]}
    (args.output / "evaluation_report.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    (args.output / "split_manifest.json").write_text(json.dumps(split_meta, indent=2) + "\n", encoding="utf-8")
    (args.output / "calibration_config.json").write_text(json.dumps({"method": "sigmoid", "fit_partition": "training only", **threshold, "production_activation": False}, indent=2) + "\n", encoding="utf-8")
    comparison_rows = []
    for name in model_specs:
        comparison_rows.append({"model": name, "validation_f1": validation_results[name]["metrics_at_0_5"]["f1"], "validation_macro_f1": validation_results[name]["metrics_at_0_5"]["macro_f1"], "validation_recall": validation_results[name]["metrics_at_0_5"]["recall"], "validation_precision": validation_results[name]["metrics_at_0_5"]["precision"], "holdout_f1_at_0_5": holdout_results[name]["metrics_at_0_5"]["f1"], "holdout_macro_f1_at_0_5": holdout_results[name]["metrics_at_0_5"]["macro_f1"], "holdout_recall_at_0_5": holdout_results[name]["metrics_at_0_5"]["recall"], "holdout_precision_at_0_5": holdout_results[name]["metrics_at_0_5"]["precision"]})
    pd.DataFrame(comparison_rows).to_csv(args.output / "model_comparison.csv", index=False)
    print(json.dumps({"artifact_directory": str(args.output), "split": split_meta, "selected_model": selected_name, "selected_calibrated_results": calibrated_results, "warning_list_statistics": warning_stats, "training_duration_seconds": result["training_duration_seconds"], "peak_process_memory_mb": peak_memory, "production_activation": False}, indent=2))


if __name__ == "__main__":
    main()
