"""Train and evaluate Phase 03 phoneme assessment research candidates.

All models use native SpeechOcean762 phone-accuracy annotations on the strict
candidate.  The official test speakers remain untouched until final holdout
evaluation.  This script never registers a model with the application.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import time
from pathlib import Path
from typing import Any, Callable

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.ensemble import RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from app.ml.phoneme_assessment import (  # noqa: E402
    ACOUSTIC_FEATURE_NAMES,
    NATIVE_SCORE_MAX,
    NATIVE_SCORE_MIN,
    NATIVE_SCORE_SCALE,
    PRODUCTION_ACTIVATION,
    regression_metrics,
    speaker_disjoint_partition,
    validate_feature_target_separation,
)


SEED = 42
TARGET = "native_phone_accuracy"
PRACTICE_WORDS = {
    "AA": ["father", "calm", "palm"],
    "AE": ["cat", "map", "academic"],
    "AH": ["cup", "luck", "study"],
    "AO": ["thought", "law", "talk"],
    "AW": ["house", "power", "allow"],
    "AY": ["time", "idea", "practice"],
    "B": ["book", "able", "lab"],
    "CH": ["chair", "teacher", "nature"],
    "D": ["day", "reading", "mind"],
    "DH": ["this", "weather", "breathe"],
    "EH": ["bed", "better", "essay"],
    "ER": ["learn", "early", "word"],
    "EY": ["day", "paper", "training"],
    "F": ["fine", "coffee", "life"],
    "G": ["go", "again", "language"],
    "HH": ["home", "ahead", "help"],
    "IH": ["sit", "listen", "little"],
    "IY": ["see", "reading", "easy"],
    "JH": ["job", "usually", "bridge"],
    "K": ["key", "academic", "speak"],
    "L": ["learn", "lesson", "all"],
    "M": ["make", "grammar", "time"],
    "N": ["name", "English", "learn"],
    "NG": ["sing", "English", "learning"],
    "OW": ["go", "open", "know"],
    "OY": ["boy", "choice", "enjoy"],
    "P": ["practice", "paper", "speak"],
    "R": ["read", "around", "correct"],
    "S": ["see", "lesson", "practice"],
    "SH": ["she", "short", "English"],
    "T": ["test", "writing", "student"],
    "TH": ["think", "three", "thank"],
    "UH": ["book", "good", "could"],
    "UW": ["food", "school", "new"],
    "V": ["very", "every", "improve"],
    "W": ["we", "word", "away"],
    "Y": ["yes", "use", "year"],
    "Z": ["zero", "easy", "these"],
    "ZH": ["measure", "vision", "usual"],
}


def clip_native(values: np.ndarray) -> np.ndarray:
    return np.clip(np.asarray(values, dtype=np.float64), NATIVE_SCORE_MIN, NATIVE_SCORE_MAX)


def ridge_pipeline(alpha: float) -> Pipeline:
    return Pipeline(
        [
            ("imputer", SimpleImputer(strategy="median", add_indicator=True)),
            ("scale", StandardScaler()),
            ("model", Ridge(alpha=alpha)),
        ]
    )


def forest_pipeline() -> Pipeline:
    return Pipeline(
        [
            ("imputer", SimpleImputer(strategy="median", add_indicator=True)),
            (
                "model",
                RandomForestRegressor(
                    n_estimators=120,
                    max_depth=14,
                    min_samples_leaf=2,
                    random_state=SEED,
                    n_jobs=1,
                ),
            ),
        ]
    )


def reference_predict(train_frame: pd.DataFrame, query_frame: pd.DataFrame) -> np.ndarray:
    global_mean = float(train_frame[TARGET].mean())
    means = train_frame.groupby("phone_base")[TARGET].mean().to_dict()
    return np.asarray([means.get(phone, global_mean) for phone in query_frame["phone_base"]], dtype=np.float64)


def evaluate(y_true: np.ndarray, predicted: np.ndarray) -> dict[str, float | None]:
    return regression_metrics(y_true, clip_native(predicted))


def split_indices(frame: pd.DataFrame) -> tuple[dict[str, np.ndarray], dict[str, Any]]:
    assignment = speaker_disjoint_partition(frame.to_dict("records"), seed=SEED)
    labels = frame["utterance"].map(assignment).to_numpy()
    indices = {name: np.flatnonzero(labels == name) for name in ("train", "validation", "calibration", "holdout")}
    speaker_sets = {name: set(frame.iloc[index]["speaker"].astype(str)) for name, index in indices.items()}
    names = tuple(speaker_sets)
    for left_position, left in enumerate(names):
        for right in names[left_position + 1 :]:
            if speaker_sets[left] & speaker_sets[right]:
                raise AssertionError(f"speaker overlap: {left}/{right}")
    manifest = {
        "seed": SEED,
        "official_test_is_holdout": True,
        "student_or_speaker_overlap_count": 0,
        "partitions": {
            name: {"observations": int(len(index)), "utterances": int(frame.iloc[index].utterance.nunique()), "speakers": int(frame.iloc[index].speaker.nunique())}
            for name, index in indices.items()
        },
    }
    return indices, manifest


def fit_validation_candidates(frame: pd.DataFrame, acoustic: np.ndarray, wav2vec: np.ndarray, indices: dict[str, np.ndarray]) -> tuple[dict[str, dict[str, Any]], dict[str, Callable[[pd.DataFrame], np.ndarray]], dict[str, Any]]:
    train = indices["train"]
    validation = indices["validation"]
    y = frame[TARGET].to_numpy(dtype=np.float64)
    candidates: dict[str, dict[str, Any]] = {}
    factories: dict[str, Callable[[pd.DataFrame], np.ndarray]] = {}

    dummy_prediction = np.full(len(validation), float(np.mean(y[train])))
    candidates["dummy_regressor"] = {"validation": evaluate(y[validation], dummy_prediction), "configuration": {"strategy": "mean", "fit_partition": "train"}}
    factories["dummy_regressor"] = lambda query: np.full(len(query), float(np.mean(y[train])))

    reference_prediction = reference_predict(frame.iloc[train], frame.iloc[validation])
    candidates["reference_phoneme_mean"] = {"validation": evaluate(y[validation], reference_prediction), "configuration": {"phone_key": "phone_base", "unseen_phone_fallback": "training_global_mean"}}
    factories["reference_phoneme_mean"] = lambda query: reference_predict(frame.iloc[train], query)

    best_ridge: tuple[float, float, Pipeline | None] = (float("inf"), 0.0, None)
    for alpha in (0.1, 1.0, 10.0, 100.0):
        model = ridge_pipeline(alpha)
        model.fit(acoustic[train], y[train])
        prediction = model.predict(acoustic[validation])
        score = evaluate(y[validation], prediction)["rmse"]
        if score is not None and score < best_ridge[0]:
            best_ridge = (float(score), alpha, model)
    if best_ridge[2] is None:
        raise RuntimeError("no acoustic Ridge candidate fitted")
    candidates["ridge_acoustic"] = {"validation": evaluate(y[validation], best_ridge[2].predict(acoustic[validation])), "configuration": {"alpha_grid": [0.1, 1.0, 10.0, 100.0], "selected_alpha": best_ridge[1], "feature_schema": "14 aligned phoneme acoustic summaries"}}
    factories["ridge_acoustic"] = lambda query: best_ridge[2].predict(query.attrs["feature_matrix"])

    forest = forest_pipeline()
    forest.fit(acoustic[train], y[train])
    candidates["random_forest_acoustic"] = {"validation": evaluate(y[validation], forest.predict(acoustic[validation])), "configuration": {"n_estimators": 120, "max_depth": 14, "min_samples_leaf": 2, "n_jobs": 1, "feature_schema": "14 aligned phoneme acoustic summaries"}}
    factories["random_forest_acoustic"] = lambda query: forest.predict(query.attrs["feature_matrix"])

    best_wav2vec: tuple[float, float, Pipeline | None] = (float("inf"), 0.0, None)
    for alpha in (0.1, 1.0, 10.0, 100.0):
        model = ridge_pipeline(alpha)
        model.fit(wav2vec[train], y[train])
        prediction = model.predict(wav2vec[validation])
        score = evaluate(y[validation], prediction)["rmse"]
        if score is not None and score < best_wav2vec[0]:
            best_wav2vec = (float(score), alpha, model)
    if best_wav2vec[2] is None:
        raise RuntimeError("no Wav2Vec2 candidate fitted")
    candidates["ridge_frozen_wav2vec2"] = {"validation": evaluate(y[validation], best_wav2vec[2].predict(wav2vec[validation])), "configuration": {"alpha_grid": [0.1, 1.0, 10.0, 100.0], "selected_alpha": best_wav2vec[1], "feature_schema": "769 cached pooled frozen-Wav2Vec2 features; no backbone fine-tuning"}}
    factories["ridge_frozen_wav2vec2"] = lambda query: best_wav2vec[2].predict(query.attrs["feature_matrix"])
    return candidates, factories, {"ridge_acoustic": best_ridge[2], "random_forest_acoustic": forest, "ridge_frozen_wav2vec2": best_wav2vec[2]}


def selected_model_name(candidates: dict[str, dict[str, Any]]) -> str:
    return min(candidates, key=lambda name: (float(candidates[name]["validation"]["rmse"] or float("inf")), float(candidates[name]["validation"]["mae"] or float("inf"))))


def train_selected(name: str, frame: pd.DataFrame, acoustic: np.ndarray, wav2vec: np.ndarray, indices: dict[str, np.ndarray], configurations: dict[str, Any]) -> tuple[object | None, Callable[[pd.DataFrame], np.ndarray], dict[str, Any]]:
    fit = np.concatenate([indices["train"], indices["validation"]])
    y = frame[TARGET].to_numpy(dtype=np.float64)
    if name == "dummy_regressor":
        value = float(np.mean(y[fit]))
        return None, lambda query: np.full(len(query), value), {"mean": value}
    if name == "reference_phoneme_mean":
        reference = frame.iloc[fit]
        return None, lambda query: reference_predict(reference, query), {"phone_key": "phone_base", "fit_rows": int(len(fit))}
    if name == "ridge_acoustic":
        model = ridge_pipeline(float(configurations[name]["selected_alpha"]))
        model.fit(acoustic[fit], y[fit])
        return model, lambda query: model.predict(query.attrs["feature_matrix"]), configurations[name]
    if name == "random_forest_acoustic":
        model = forest_pipeline()
        model.fit(acoustic[fit], y[fit])
        return model, lambda query: model.predict(query.attrs["feature_matrix"]), configurations[name]
    if name == "ridge_frozen_wav2vec2":
        model = ridge_pipeline(float(configurations[name]["selected_alpha"]))
        model.fit(wav2vec[fit], y[fit])
        return model, lambda query: model.predict(query.attrs["feature_matrix"]), configurations[name]
    raise ValueError(f"unknown selected model: {name}")


def write_predictions(path: Path, frame: pd.DataFrame, indices: np.ndarray, prediction: np.ndarray, split_name: str) -> None:
    columns = ["candidate_row", "utterance", "speaker", "partition", "phone_symbol", "phone_base", TARGET, "start_seconds", "end_seconds", "segment_duration_seconds", "mfa_base_label_match", "alignment_quality", "recording_duration_seconds", "recording_rms", "recording_peak", "recording_clipping_fraction", "segment_rms", "segment_peak"]
    result = frame.iloc[indices][columns].copy()
    result.insert(len(result.columns), "predicted_score", clip_native(prediction))
    result.insert(len(result.columns), "residual", result["predicted_score"] - result[TARGET])
    result.insert(len(result.columns), "split", split_name)
    result.to_csv(path, index=False)


def per_phoneme_report(frame: pd.DataFrame, holdout: pd.DataFrame) -> pd.DataFrame:
    rows: list[dict[str, Any]] = []
    for phone, group in holdout.groupby("phone_base", sort=True):
        actual = group[TARGET].to_numpy(dtype=float)
        predicted = group["predicted_score"].to_numpy(dtype=float)
        metrics = regression_metrics(actual, predicted)
        rows.append({"phone_base": phone, "observations": len(group), "true_mean": float(np.mean(actual)), "true_std": float(np.std(actual)), "predicted_mean": float(np.mean(predicted)), "mae": metrics["mae"], "bias_predicted_minus_true": float(np.mean(predicted - actual)), "missing_or_failed_alignment_rate": 0.0, "mean_segment_duration_seconds": float(group["segment_duration_seconds"].mean()), "evidence_status": "repeated_holdout_evidence" if len(group) >= 5 else "limited_holdout_evidence"})
    return pd.DataFrame(rows)


def write_weakest(path: Path, inventory: list[str], holdout: pd.DataFrame) -> list[dict[str, Any]]:
    output: list[dict[str, Any]] = []
    for phone in inventory:
        group = holdout[holdout["phone_base"] == phone]
        support = int(len(group))
        practice_words = PRACTICE_WORDS.get(phone, [])
        if support == 0:
            output.append({"phoneme": phone, "observations": support, "predicted_score": None, "score_range": None, "evidence_status": "not_observed", "display": "Not enough evidence", "practice_words": practice_words, "rank_eligible": False})
        elif support < 5:
            output.append({"phoneme": phone, "observations": support, "predicted_score": None, "score_range": None, "evidence_status": "insufficient", "display": "Not enough evidence", "practice_words": practice_words, "rank_eligible": False})
        else:
            output.append({"phoneme": phone, "observations": support, "predicted_score": round(float(group["predicted_score"].mean()), 4), "score_range": None, "evidence_status": "research_observed_calibration_pending", "display": "Native research estimate; score range pending Phase 04 calibration", "practice_words": practice_words, "rank_eligible": True})
    eligible = sorted((row for row in output if row["rank_eligible"]), key=lambda row: (float(row["predicted_score"]), -int(row["observations"])))
    for rank, row in enumerate(eligible, start=1):
        row["research_rank"] = rank
    for row in output:
        row.setdefault("research_rank", None)
    payload = {"phase": "03", "research_only": True, "native_score_scale": NATIVE_SCORE_SCALE, "score_ranges": "not produced; calibration is Phase 04", "ranking_rule": "mean selected-model prediction for holdout phoneme observations with support >= 5; provisional research demonstration only", "phonemes": sorted(output, key=lambda row: (row["research_rank"] is None, row["research_rank"] or 999, row["phoneme"]))}
    path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return output


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def train(args: argparse.Namespace) -> dict[str, Any]:
    started = time.perf_counter()
    output = args.output.resolve()
    frame = pd.read_csv(output / "phoneme_candidate.csv", dtype={"utterance": str, "speaker": str, "phone_symbol": str, "phone_base": str})
    acoustic = np.load(output / "acoustic_features.npy", allow_pickle=False)
    wav2vec = np.load(output / "wav2vec2_features.npy", allow_pickle=False)
    validate_feature_target_separation(list(ACOUSTIC_FEATURE_NAMES) + [f"wav2vec2_{index:03d}" for index in range(wav2vec.shape[1])], TARGET)
    if len(frame) != len(acoustic) or len(frame) != len(wav2vec):
        raise ValueError("candidate and feature row counts differ")
    indices, split_manifest = split_indices(frame)
    candidates, _, _ = fit_validation_candidates(frame, acoustic, wav2vec, indices)
    selected = selected_model_name(candidates)
    configurations = {name: item["configuration"] for name, item in candidates.items()}
    model, predict, selected_configuration = train_selected(selected, frame, acoustic, wav2vec, indices, configurations)

    def predict_frame(subset: pd.DataFrame, matrix: np.ndarray) -> np.ndarray:
        subset.attrs["feature_matrix"] = matrix
        return clip_native(predict(subset))

    calibration_prediction = predict_frame(frame.iloc[indices["calibration"]].copy(), acoustic[indices["calibration"]] if selected in {"ridge_acoustic", "random_forest_acoustic"} else wav2vec[indices["calibration"]] if selected == "ridge_frozen_wav2vec2" else np.empty((len(indices["calibration"]), 0)))
    holdout_prediction = predict_frame(frame.iloc[indices["holdout"]].copy(), acoustic[indices["holdout"]] if selected in {"ridge_acoustic", "random_forest_acoustic"} else wav2vec[indices["holdout"]] if selected == "ridge_frozen_wav2vec2" else np.empty((len(indices["holdout"]), 0)))
    validation_prediction = candidates[selected]["validation"]
    write_predictions(output / "calibration_predictions.csv", frame, indices["calibration"], calibration_prediction, "calibration")
    write_predictions(output / "holdout_predictions.csv", frame, indices["holdout"], holdout_prediction, "holdout")
    holdout_frame = pd.read_csv(output / "holdout_predictions.csv")
    per_phoneme = per_phoneme_report(frame, holdout_frame)
    per_phoneme.to_csv(output / "per_phoneme_error.csv", index=False)
    speaker_summary = holdout_frame.groupby("speaker", as_index=False).apply(lambda group: pd.Series({"observations": len(group), "mae": float(np.mean(np.abs(group["predicted_score"] - group[TARGET]))), "bias_predicted_minus_true": float(np.mean(group["predicted_score"] - group[TARGET]))}), include_groups=False)
    speaker_summary.to_csv(output / "speaker_error_summary.csv", index=False)
    inventory = json.loads((output / "phoneme_inventory.json").read_text(encoding="utf-8"))
    weakest = write_weakest(output / "weakest_phoneme_holdout.json", inventory, holdout_frame)

    model_directory = output / "models"
    model_directory.mkdir(exist_ok=True)
    model_path: Path | None = None
    if model is not None:
        model_path = model_directory / "selected_model.joblib"
        joblib.dump(model, model_path)
    (model_directory / "selected_model_config.json").write_text(json.dumps({"selected_model": selected, "configuration": selected_configuration, "production_activation": PRODUCTION_ACTIVATION}, indent=2), encoding="utf-8")
    report = {
        "phase": "03",
        "dataset": "SpeechOcean762",
        "target": {"column": TARGET, "scale": NATIVE_SCORE_SCALE, "not_ielts_band": True},
        "candidate_observations": int(len(frame)),
        "split": split_manifest,
        "model_selection": {"metric": "validation RMSE", "holdout_used_for_selection": False, "selected_model": selected},
        "candidate_results": candidates,
        "selected_configuration": selected_configuration,
        "selected_validation_metrics": validation_prediction,
        "selected_calibration_metrics": evaluate(frame.iloc[indices["calibration"]][TARGET].to_numpy(float), calibration_prediction),
        "selected_holdout_metrics": evaluate(frame.iloc[indices["holdout"]][TARGET].to_numpy(float), holdout_prediction),
        "calibration_artifact": "calibration_predictions.csv",
        "weakest_phoneme_artifact": "weakest_phoneme_holdout.json",
        "per_phoneme_artifact": "per_phoneme_error.csv",
        "model_artifact": str(model_path.relative_to(output)) if model_path else None,
        "model_sha256": sha256_file(model_path) if model_path else None,
        "training_seconds": round(time.perf_counter() - started, 3),
        "dependency_versions": {"numpy": np.__version__, "pandas": pd.__version__, "scikit_learn": sklearn.__version__, "joblib": joblib.__version__},
        "production_activation": PRODUCTION_ACTIVATION,
        "research_only": True,
        "limitations": [
            "The target is SpeechOcean762 native phone accuracy on a Mandarin-background corpus, not an IELTS band.",
            "MFA boundaries are timing evidence only and do not prove phoneme correctness.",
            "Strict count matching and the prior cache contract reduce the candidate to 3,033 utterances and 55,096 phone observations.",
            "The holdout is the official SpeechOcean762 test split but has prior project-level research artifacts; it is disclosed rather than called untouched.",
            "Phase 04 must calibrate score ranges and weak-evidence thresholds; this phase emits no arbitrary interval or confidence percentage.",
            "The Mandarin-background dataset does not validate Pakistani-English learner performance.",
        ],
    }
    (output / "evaluation_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    comparison_rows = []
    y = frame[TARGET].to_numpy(float)
    for name, item in candidates.items():
        train_model = frame.iloc[indices["train"]]
        if name == "dummy_regressor":
            holdout = np.full(len(indices["holdout"]), float(train_model[TARGET].mean()))
        elif name == "reference_phoneme_mean":
            holdout = reference_predict(train_model, frame.iloc[indices["holdout"]])
        elif name == "ridge_acoustic":
            m = ridge_pipeline(float(item["configuration"]["selected_alpha"])); m.fit(acoustic[indices["train"]], y[indices["train"]]); holdout = m.predict(acoustic[indices["holdout"]])
        elif name == "random_forest_acoustic":
            m = forest_pipeline(); m.fit(acoustic[indices["train"]], y[indices["train"]]); holdout = m.predict(acoustic[indices["holdout"]])
        else:
            m = ridge_pipeline(float(item["configuration"]["selected_alpha"])); m.fit(wav2vec[indices["train"]], y[indices["train"]]); holdout = m.predict(wav2vec[indices["holdout"]])
        comparison_rows.append({"model": name, **{f"validation_{key}": value for key, value in item["validation"].items()}, **{f"holdout_{key}": value for key, value in evaluate(y[indices["holdout"]], holdout).items()}})
    pd.DataFrame(comparison_rows).to_csv(output / "model_comparison.csv", index=False)
    manifest = {"phase": "03", "selected_model": selected, "production_activation": PRODUCTION_ACTIVATION, "files": {}}
    for path in sorted(output.rglob("*")):
        if path.is_file() and path.name != "artifact_manifest.json":
            manifest["files"][str(path.relative_to(output))] = {"bytes": path.stat().st_size, "sha256": sha256_file(path)}
    (output / "artifact_manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))
    return report


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=Path("storage/models/phoneme_assessment_research_v1"))
    train(parser.parse_args())


if __name__ == "__main__":
    main()
