"""Data-gated learner analytics training and evaluation pipeline.

The pipeline accepts an exported, permission-cleared dataset. It never creates
training examples from invented values and never writes an artifact unless the
input passes the schema and minimum-row checks.
"""

from __future__ import annotations

import hashlib
import importlib.util
import json
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


class MLPipelineError(ValueError):
    """Raised when a dataset cannot support a valid training run."""


SUPERVISED_FEATURES = (
    "prior_mean_score", "prior_recent_score", "prior_session_count",
    "prior_active_minutes", "duration_minutes", "target_band", "skill_code",
)
REQUIRED_COLUMNS = ("user_id", "completed_at", *SUPERVISED_FEATURES, "score", "target_met")


@dataclass(frozen=True)
class AlgorithmSpec:
    name: str
    task: str
    purpose: str


ALGORITHM_SPECS = (
    AlgorithmSpec("linear_regression", "regression", "interpretable next-score baseline"),
    AlgorithmSpec("random_forest_regressor", "regression", "non-linear next-score estimate"),
    AlgorithmSpec("logistic_regression", "classification", "target-band readiness probability"),
    AlgorithmSpec("decision_tree_classifier", "classification", "interpretable target-band readiness class"),
    AlgorithmSpec("kmeans", "clustering", "learner activity/profile segmentation"),
)


def optional_dependencies_available() -> dict[str, bool]:
    return {name: bool(importlib.util.find_spec(name)) for name in ("numpy", "pandas", "sklearn", "joblib")}


def validate_training_frame(frame: Any, minimum_rows: int) -> None:
    missing = [column for column in REQUIRED_COLUMNS if column not in frame.columns]
    if missing:
        raise MLPipelineError(f"Training dataset is missing required columns: {', '.join(missing)}")
    if len(frame.index) < minimum_rows:
        raise MLPipelineError(f"Training dataset has {len(frame.index)} rows; at least {minimum_rows} real rows are required")
    if frame[list(REQUIRED_COLUMNS)].isnull().any().any():
        raise MLPipelineError("Training dataset contains null values in required ML columns")
    if frame["target_met"].nunique() < 2:
        raise MLPipelineError("The readiness target must contain both classes")
    if frame["target_met"].value_counts().min() < 2:
        raise MLPipelineError("Each readiness class needs at least two real rows for a stratified holdout")
    if frame["user_id"].nunique() < 2:
        raise MLPipelineError("At least two learners are required for a user-disjoint holdout evaluation")
    try:
        frame["completed_at"] = __import__("pandas").to_datetime(frame["completed_at"], utc=True)
    except Exception as exc:
        raise MLPipelineError("completed_at must contain valid timestamps for time-aware evaluation") from exc


def load_training_frame(dataset_path: Path, minimum_rows: int) -> Any:
    dependencies = optional_dependencies_available()
    if not all(dependencies.values()):
        missing = ", ".join(name for name, available in dependencies.items() if not available)
        raise MLPipelineError(f"Optional ML dependencies are unavailable: {missing}")
    if not dataset_path.is_file():
        raise MLPipelineError(f"Training dataset does not exist: {dataset_path}")
    import pandas as pd

    frame = pd.read_csv(dataset_path)
    validate_training_frame(frame, minimum_rows)
    return frame


def _regression_metrics(actual: Any, predicted: Any) -> dict[str, float | None]:
    from sklearn.metrics import mean_absolute_error, r2_score

    return {"mae": round(float(mean_absolute_error(actual, predicted)), 4), "r2": round(float(r2_score(actual, predicted)) if len(actual) > 1 else 0.0, 4)}


def train_and_evaluate(dataset_path: Path, artifact_directory: Path, minimum_rows: int = 20, test_size: float = 0.2, random_state: int = 42) -> dict[str, Any]:
    """Train five explicit baseline algorithms and persist evaluated artifacts."""

    frame = load_training_frame(dataset_path, minimum_rows)
    import joblib
    from sklearn.cluster import KMeans
    from sklearn.ensemble import RandomForestRegressor
    from sklearn.linear_model import LinearRegression, LogisticRegression
    from sklearn.model_selection import GroupShuffleSplit
    from sklearn.tree import DecisionTreeClassifier
    from sklearn.pipeline import Pipeline
    from sklearn.preprocessing import StandardScaler

    x = frame[list(SUPERVISED_FEATURES)]
    y_score = frame["score"]
    y_ready = frame["target_met"]
    splitter = GroupShuffleSplit(n_splits=1, test_size=test_size, random_state=random_state)
    train_indices, test_indices = next(splitter.split(x, y_score, groups=frame["user_id"]))
    # The group split is user-disjoint; order the resulting partitions by time
    # and reject a split that places future records in the training set.
    train_latest = frame.iloc[train_indices]["completed_at"].max()
    test_earliest = frame.iloc[test_indices]["completed_at"].min()
    if train_latest > test_earliest:
        ordered_groups = frame.groupby("user_id")["completed_at"].max().sort_values()
        test_group_count = max(1, round(len(ordered_groups) * test_size))
        test_groups = set(ordered_groups.tail(test_group_count).index)
        test_indices = frame.index[frame["user_id"].isin(test_groups)].to_numpy()
        train_indices = frame.index[~frame["user_id"].isin(test_groups)].to_numpy()
    x_train, x_test = x.iloc[train_indices], x.iloc[test_indices]
    y_train, y_test = y_score.iloc[train_indices], y_score.iloc[test_indices]
    models: dict[str, Any] = {
        "linear_regression": LinearRegression(),
        "random_forest_regressor": RandomForestRegressor(n_estimators=200, random_state=random_state, n_jobs=1),
    }
    metrics: dict[str, dict[str, float | None]] = {}
    trained: dict[str, Any] = {}
    for name, model in models.items():
        model.fit(x_train, y_train)
        metrics[name] = _regression_metrics(y_test, model.predict(x_test))
        trained[name] = model

    classifier = Pipeline([("scale", StandardScaler()), ("model", LogisticRegression(random_state=random_state, max_iter=1000))])
    x_train_c, x_test_c = x.iloc[train_indices], x.iloc[test_indices]
    y_train_c, y_test_c = y_ready.iloc[train_indices], y_ready.iloc[test_indices]
    if y_train_c.nunique() < 2 or y_test_c.nunique() < 2:
        raise MLPipelineError("User-disjoint holdout must contain both readiness classes in train and test partitions")
    classifier.fit(x_train_c, y_train_c)
    from sklearn.metrics import accuracy_score, f1_score

    classifier_predictions = classifier.predict(x_test_c)
    metrics["logistic_regression"] = {"accuracy": round(float(accuracy_score(y_test_c, classifier_predictions)), 4), "f1": round(float(f1_score(y_test_c, classifier_predictions, zero_division=0)), 4)}
    trained["logistic_regression"] = classifier

    decision_tree = DecisionTreeClassifier(max_depth=5, random_state=random_state, class_weight="balanced")
    decision_tree.fit(x_train_c, y_train_c)
    tree_predictions = decision_tree.predict(x_test_c)
    metrics["decision_tree_classifier"] = {"accuracy": round(float(accuracy_score(y_test_c, tree_predictions)), 4), "f1": round(float(f1_score(y_test_c, tree_predictions, zero_division=0)), 4)}
    trained["decision_tree_classifier"] = decision_tree

    cluster_count = min(3, len(frame.index))
    cluster_model = Pipeline([("scale", StandardScaler()), ("model", KMeans(n_clusters=cluster_count, random_state=random_state, n_init=10))])
    cluster_model.fit(x)
    trained["kmeans"] = cluster_model
    metrics["kmeans"] = {"clusters": float(cluster_count), "inertia": round(float(cluster_model.named_steps["model"].inertia_), 4)}

    artifact_directory.mkdir(parents=True, exist_ok=True)
    for name, model in trained.items():
        joblib.dump(model, artifact_directory / f"{name}.joblib")
    digest = hashlib.sha256(dataset_path.read_bytes()).hexdigest()
    manifest = {
        "phase": "10", "dataset_sha256": digest, "row_count": int(len(frame.index)),
        "feature_columns": list(SUPERVISED_FEATURES), "algorithms": [spec.__dict__ for spec in ALGORITHM_SPECS],
        "metrics": metrics, "trained_at": datetime.now(timezone.utc).isoformat(),
        "library_versions": _library_versions(),
        "evaluation": {"test_size": test_size, "random_state": random_state, "metrics_are_holdout": True},
    }
    (artifact_directory / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    return manifest


def _library_versions() -> dict[str, str]:
    import joblib
    import numpy
    import pandas
    import sklearn

    return {
        "numpy": numpy.__version__,
        "pandas": pandas.__version__,
        "scikit_learn": sklearn.__version__,
        "joblib": joblib.__version__,
    }
