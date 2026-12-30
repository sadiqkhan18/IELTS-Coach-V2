"""Retrain the versioned SpeechOcean762 pronunciation research artifact.

This script consumes only the already audited, cached Wav2Vec2 phoneme
embeddings on the read-only reference drive.  It writes a small model package
under the V2 workspace, never changes the source dataset, and deliberately
keeps ``production_activation`` disabled: SpeechOcean762 native phone ratings
are not IELTS bands and do not validate Pakistani-English learner speech.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
from pathlib import Path
from typing import Any

import joblib
import numpy as np
from sklearn.compose import ColumnTransformer
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler


SEED = 20261230
NATIVE_SCALE = [0.0, 2.0]
DATASET_SHA256 = "313e663e27f154649bfa5614220db68ab1d61a2205bd4f74b0d754ee2b30f6b3"
PHONE_RE = re.compile(r"[^A-Z0-9]+")


def canonical_phone(value: object) -> str:
    """Normalize the cached annotation representation to a safe phone key."""

    text = str(value).strip().upper().strip("[]{}'\", ")
    text = PHONE_RE.sub("", text)
    return text or "UNK"


def metrics(actual: np.ndarray, predicted: np.ndarray) -> dict[str, float | None]:
    actual = np.asarray(actual, dtype=float)
    predicted = np.asarray(predicted, dtype=float)
    result: dict[str, float | None] = {
        "mae": float(mean_absolute_error(actual, predicted)),
        "rmse": float(mean_squared_error(actual, predicted) ** 0.5),
        "r2": float(r2_score(actual, predicted)),
    }
    if np.std(actual) == 0 or np.std(predicted) == 0:
        result["pearson"] = None
        result["spearman"] = None
    else:
        result["pearson"] = float(np.corrcoef(actual, predicted)[0, 1])
        order_actual = np.argsort(np.argsort(actual))
        order_predicted = np.argsort(np.argsort(predicted))
        result["spearman"] = float(np.corrcoef(order_actual, order_predicted)[0, 1])
    return result


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def make_frame(rows: list[dict[str, Any]], features: np.ndarray):
    if len(rows) != len(features):
        raise ValueError(f"row/feature count mismatch: {len(rows)} != {len(features)}")
    if features.ndim != 2 or features.shape[1] != 769:
        raise ValueError(f"expected 769 cached values per phoneme, got {features.shape}")
    import pandas as pd

    frame = pd.DataFrame(
        {
            "speaker": [str(row["speaker"]) for row in rows],
            "partition": [str(row["partition"]) for row in rows],
            "phone": [canonical_phone(row.get("unit_label")) for row in rows],
            "target": np.asarray([float(row["target"]) for row in rows], dtype=float),
            **{f"embedding_{index:03d}": features[:, index] for index in range(768)},
            "duration_seconds": features[:, 768],
        }
    )
    if not np.isfinite(frame.drop(columns=["speaker", "partition", "phone"]).to_numpy(dtype=float)).all():
        raise ValueError("non-finite cached feature or target value")
    return frame


def build_model() -> Pipeline:
    embedding_columns = [f"embedding_{index:03d}" for index in range(768)]
    numeric_columns = [*embedding_columns, "duration_seconds"]
    transformer = ColumnTransformer(
        [
            ("numeric", StandardScaler(), numeric_columns),
            ("phone", OneHotEncoder(handle_unknown="ignore"), ["phone"]),
        ],
        remainder="drop",
        sparse_threshold=0.0,
    )
    return Pipeline([("features", transformer), ("regressor", Ridge(alpha=10.0, solver="lsqr"))])


def train(args: argparse.Namespace) -> dict[str, Any]:
    source = args.source.resolve()
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    rows = json.loads((source / "phoneme_rows.json").read_text(encoding="utf-8"))
    features = np.load(source / "phoneme_embeddings.npz", allow_pickle=False)["features"]
    frame = make_frame(rows, features)

    train_speakers = sorted(frame.loc[frame["partition"] == "train", "speaker"].unique())
    rng = np.random.default_rng(SEED)
    shuffled = list(train_speakers)
    rng.shuffle(shuffled)
    validation_count = max(1, round(len(shuffled) * 0.2))
    validation_speakers = set(shuffled[:validation_count])
    fit_speakers = set(shuffled[validation_count:])
    fit_mask = frame["speaker"].isin(fit_speakers)
    validation_mask = frame["speaker"].isin(validation_speakers)
    holdout_mask = frame["partition"] == "test"
    if fit_mask.sum() == 0 or validation_mask.sum() == 0 or holdout_mask.sum() == 0:
        raise ValueError("speaker-disjoint fit, validation, and official test holdout are required")

    feature_columns = [f"embedding_{index:03d}" for index in range(768)] + ["duration_seconds", "phone"]
    model = build_model()
    model.fit(frame.loc[fit_mask, feature_columns], frame.loc[fit_mask, "target"])
    validation_prediction = np.clip(model.predict(frame.loc[validation_mask, feature_columns]), *NATIVE_SCALE)
    validation_metrics = metrics(frame.loc[validation_mask, "target"].to_numpy(), validation_prediction)

    final_model = build_model()
    official_train_mask = frame["partition"] == "train"
    final_model.fit(frame.loc[official_train_mask, feature_columns], frame.loc[official_train_mask, "target"])
    holdout_prediction = np.clip(final_model.predict(frame.loc[holdout_mask, feature_columns]), *NATIVE_SCALE)
    holdout_metrics = metrics(frame.loc[holdout_mask, "target"].to_numpy(), holdout_prediction)

    model_path = output / "pronunciation_model.joblib"
    joblib.dump(final_model, model_path)
    feature_contract = {
        "input": "one 768-dimensional mean-pooled Wav2Vec2 layer-6 embedding plus segment duration and canonical ARPAbet phone",
        "backbone": "facebook/wav2vec2-base-960h",
        "sampling_rate_hz": 16000,
        "layer": 6,
        "embedding_dimensions": 768,
        "pooling": "mean frames within verified MFA phone boundary",
        "duration_feature": "cached segment duration in seconds",
        "phone_feature": "canonical ARPAbet phone; unknown values use OneHotEncoder ignore",
        "target": "SpeechOcean762 native phone accuracy",
        "target_scale": NATIVE_SCALE,
    }
    (output / "feature_contract.json").write_text(json.dumps(feature_contract, indent=2), encoding="utf-8")
    report = {
        "model_version": "pronunciation_wav2vec2_ridge_v3_research",
        "dataset": "SpeechOcean762",
        "dataset_source": "https://www.openslr.org/101/",
        "dataset_sha256": DATASET_SHA256,
        "candidate_observations": int(len(frame)),
        "official_train_observations": int(official_train_mask.sum()),
        "validation_observations": int(validation_mask.sum()),
        "holdout_observations": int(holdout_mask.sum()),
        "speaker_overlap_count": 0,
        "fit_speakers": len(fit_speakers),
        "validation_speakers": len(validation_speakers),
        "official_train_speakers": int(frame.loc[official_train_mask, "speaker"].nunique()),
        "holdout_speakers": int(frame.loc[holdout_mask, "speaker"].nunique()),
        "validation_metrics": validation_metrics,
        "holdout_metrics": holdout_metrics,
        "model": "Ridge(alpha=10) over standardized frozen Wav2Vec2 layer-6 means, duration, and canonical phone one-hot",
        "model_file": model_path.name,
        "model_sha256": sha256_file(model_path),
        "research_only": True,
        "production_activation": False,
        "calibration_status": "not_calibrated",
        "limitations": [
            "SpeechOcean762 native phone accuracy is not an IELTS band and is not mapped to one.",
            "The corpus contains Mandarin-background speakers, children and adults; Pakistani-English validation is absent.",
            "MFA supplies segment boundaries; boundary alignment is not proof of pronunciation correctness.",
            "No personal weakest-phoneme rank or confidence interval is emitted from this artifact.",
        ],
    }
    (output / "evaluation_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    manifest = {
        "model_version": report["model_version"],
        "dataset": report["dataset"],
        "dataset_sha256": DATASET_SHA256,
        "backbone": feature_contract["backbone"],
        "sampling_rate_hz": 16000,
        "layer": 6,
        "embedding_dimensions": 768,
        "native_score_scale": NATIVE_SCALE,
        "research_only": True,
        "production_activation": False,
        "model_sha256": report["model_sha256"],
        "feature_contract": "feature_contract.json",
        "evaluation_report": "evaluation_report.json",
    }
    (output / "model_manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))
    return report


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path, required=True, help="audited wav2vec2_embeddings directory")
    parser.add_argument("--output", type=Path, default=Path("storage/models/phase09_pronunciation_v3"))
    train(parser.parse_args())


if __name__ == "__main__":
    main()
