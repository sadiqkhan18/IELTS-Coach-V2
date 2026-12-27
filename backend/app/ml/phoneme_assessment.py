"""Research-only SpeechOcean762 phoneme assessment contracts.

This module deliberately contains no production scoring path.  It provides
small, dependency-light validation helpers shared by the Phase 03 preparation
script and its regression tests.
"""

from __future__ import annotations

import math
import re
from collections.abc import Iterable, Sequence
from typing import Any

import numpy as np


NATIVE_SCORE_MIN = 0.0
NATIVE_SCORE_MAX = 2.0
NATIVE_SCORE_STEP = 0.2
NATIVE_SCORE_SCALE = "SpeechOcean762 phone accuracy; native 0.0-2.0 scale"
PRODUCTION_ACTIVATION = False
MIN_SEGMENT_SECONDS = 0.005

ACOUSTIC_FEATURE_NAMES = (
    "duration_seconds",
    "log_duration",
    "mean_energy",
    "std_energy",
    "mean_zero_crossing_rate",
    "std_zero_crossing_rate",
    "mean_spectral_centroid",
    "std_spectral_centroid",
    "mean_spectral_bandwidth",
    "mean_spectral_rolloff",
    "mean_spectral_flux",
    "std_spectral_flux",
    "silence_ratio",
    "peak_energy",
)

FORBIDDEN_FEATURE_NAMES = {
    "target",
    "native_phone_accuracy",
    "score",
    "speaker",
    "utterance",
    "recording_id",
    "phone_label",
    "phones_accuracy",
}


def canonical_phone(label: object) -> str:
    """Normalize an ARPAbet-like label for grouping, not correctness labelling."""

    value = str(label).strip().upper().strip("[](){}'\", ")
    return re.sub(r"\d+$", "", value)


def flatten_phone_annotations(words: Iterable[dict[str, Any]]) -> list[tuple[str, float]]:
    """Return source phone labels and native scores without inventing records."""

    result: list[tuple[str, float]] = []
    for word in words:
        phones = word.get("phones")
        scores = word.get("phones-accuracy")
        if not isinstance(phones, list) or not isinstance(scores, list):
            raise ValueError("A word is missing list-valued phones or phones-accuracy")
        if len(phones) != len(scores):
            raise ValueError("phones and phones-accuracy have different lengths")
        for phone, score in zip(phones, scores):
            result.append((str(phone), float(score)))
    return result


def validate_native_score(value: float) -> bool:
    """Validate the documented 0.0-2.0 native score grid."""

    if not math.isfinite(float(value)):
        return False
    if value < NATIVE_SCORE_MIN - 1e-8 or value > NATIVE_SCORE_MAX + 1e-8:
        return False
    steps = round((float(value) - NATIVE_SCORE_MIN) / NATIVE_SCORE_STEP)
    return math.isclose(float(value), steps * NATIVE_SCORE_STEP, abs_tol=1e-7)


def validate_boundary(start: float, end: float, recording_duration: float) -> tuple[bool, str | None]:
    """Validate a real alignment interval; never repair an invalid boundary."""

    values = (float(start), float(end), float(recording_duration))
    if not all(math.isfinite(value) for value in values):
        return False, "non_finite_timestamp"
    if recording_duration <= 0:
        return False, "invalid_recording_duration"
    if start < 0 or end <= start:
        return False, "non_positive_interval"
    if end > recording_duration + 1e-4:
        return False, "boundary_outside_recording"
    if end - start < MIN_SEGMENT_SECONDS:
        return False, "excessively_short_segment"
    return True, None


def validate_feature_target_separation(feature_names: Sequence[str], target_name: str = "native_phone_accuracy") -> None:
    """Raise when a target, identity, or recording identifier enters features."""

    lowered = {str(name).lower() for name in feature_names}
    forbidden = {name.lower() for name in FORBIDDEN_FEATURE_NAMES}
    overlap = lowered & forbidden
    if target_name.lower() in lowered:
        overlap.add(target_name.lower())
    if overlap:
        raise ValueError(f"forbidden feature columns: {sorted(overlap)}")


def speaker_disjoint_partition(rows: Sequence[dict[str, Any]], seed: int = 42) -> dict[str, str]:
    """Assign train speakers to train/validation/calibration and preserve test.

    The official SpeechOcean762 test partition remains the final holdout.  The
    official training speakers are split deterministically into 60/20/20
    speaker groups for fitting, model selection and score-range calibration.
    """

    train_speakers = sorted({str(row["speaker"]) for row in rows if row.get("partition") == "train"})
    if len(train_speakers) < 5:
        raise ValueError("At least five training speakers are required")
    rng = np.random.default_rng(seed)
    shuffled = list(np.asarray(train_speakers, dtype=object)[rng.permutation(len(train_speakers))])
    train_count = max(1, int(round(len(shuffled) * 0.6)))
    validation_count = max(1, int(round(len(shuffled) * 0.2)))
    if train_count + validation_count >= len(shuffled):
        validation_count = max(1, len(shuffled) - train_count - 1)
    fit_speakers = set(shuffled[:train_count])
    validation_speakers = set(shuffled[train_count : train_count + validation_count])
    calibration_speakers = set(shuffled[train_count + validation_count :])
    if fit_speakers & validation_speakers or fit_speakers & calibration_speakers or validation_speakers & calibration_speakers:
        raise AssertionError("speaker split overlap")

    assignment: dict[str, str] = {}
    for row in rows:
        utterance = str(row["utterance"])
        partition = str(row["partition"])
        speaker = str(row["speaker"])
        if partition == "test":
            assignment[utterance] = "holdout"
        elif speaker in fit_speakers:
            assignment[utterance] = "train"
        elif speaker in validation_speakers:
            assignment[utterance] = "validation"
        elif speaker in calibration_speakers:
            assignment[utterance] = "calibration"
        else:
            raise AssertionError(f"unassigned speaker: {speaker}")
    return assignment


def regression_metrics(y_true: Sequence[float], prediction: Sequence[float]) -> dict[str, float | None]:
    """Return the required regression metrics without fabricating correlations."""

    actual = np.asarray(y_true, dtype=np.float64)
    predicted = np.asarray(prediction, dtype=np.float64)
    if actual.size == 0 or actual.size != predicted.size:
        raise ValueError("metric arrays must be non-empty and equal length")
    residual = predicted - actual
    result: dict[str, float | None] = {
        "mae": float(np.mean(np.abs(residual))),
        "rmse": float(np.sqrt(np.mean(residual**2))),
        "r_squared": float(1.0 - (np.sum(residual**2) / np.sum((actual - np.mean(actual)) ** 2))) if np.ptp(actual) else None,
        "pearson": None,
        "spearman": None,
    }
    if np.ptp(actual) and np.ptp(predicted):
        result["pearson"] = float(np.corrcoef(actual, predicted)[0, 1])
        actual_rank = np.argsort(np.argsort(actual, kind="mergesort"), kind="mergesort").astype(float)
        predicted_rank = np.argsort(np.argsort(predicted, kind="mergesort"), kind="mergesort").astype(float)
        result["spearman"] = float(np.corrcoef(actual_rank, predicted_rank)[0, 1])
    return result
