"""Research-only uncertainty and pronunciation evidence policies.

The functions here are deliberately separate from production speech routes.
They support Phase 04 calibration artifacts and a future typed integration;
they do not activate pronunciation scoring.
"""

from __future__ import annotations

import math
from enum import Enum
from typing import Any, Iterable

import numpy as np


NATIVE_SCORE_SCALE = "SpeechOcean762 phone accuracy; native 0.0-2.0 scale"
NATIVE_SCORE_MIN = 0.0
NATIVE_SCORE_MAX = 2.0
NOMINAL_COVERAGE = 0.90
MIN_PERSONAL_PHONEME_OBSERVATIONS = 5
MIN_PERSONAL_SUPPORTED_PHONEMES = 3
MAX_EDUCATIONAL_INTERVAL_WIDTH = 0.50
PRODUCTION_ACTIVATION = False


class EvidenceStatus(str, Enum):
    AVAILABLE = "AVAILABLE"
    NOT_ENOUGH_EVIDENCE = "NOT_ENOUGH_EVIDENCE"
    UNSUPPORTED = "UNSUPPORTED"
    PROCESSING_FAILED = "PROCESSING_FAILED"


def finite_sample_absolute_residual_quantile(residuals: Iterable[float], coverage: float = NOMINAL_COVERAGE) -> float:
    """Return the corrected split-conformal order statistic.

    For n calibration values, the selected one-based rank is
    ceil((n + 1) * coverage), capped at n. The function uses only calibration
    residuals and does not inspect holdout labels.
    """

    values = np.asarray(list(residuals), dtype=np.float64)
    values = values[np.isfinite(values)]
    if values.size == 0:
        raise ValueError("at least one finite calibration residual is required")
    if not 0 < coverage < 1:
        raise ValueError("coverage must be between zero and one")
    rank = min(values.size, max(1, int(math.ceil((values.size + 1) * coverage))))
    return float(np.sort(values)[rank - 1])


def clipped_prediction_interval(prediction: float, residual_quantile: float) -> tuple[float, float]:
    """Apply a native-scale conformal interval and clip only to valid bounds."""

    if not math.isfinite(float(prediction)) or not math.isfinite(float(residual_quantile)) or residual_quantile < 0:
        raise ValueError("prediction and residual quantile must be finite")
    return (
        round(max(NATIVE_SCORE_MIN, float(prediction) - float(residual_quantile)), 6),
        round(min(NATIVE_SCORE_MAX, float(prediction) + float(residual_quantile)), 6),
    )


def rankdata_average(values: Iterable[float]) -> np.ndarray:
    """Return average ranks with ties handled explicitly."""

    values_array = np.asarray(list(values), dtype=np.float64)
    order = np.argsort(values_array, kind="mergesort")
    ranks = np.empty(values_array.size, dtype=np.float64)
    position = 0
    while position < len(order):
        end = position + 1
        while end < len(order) and values_array[order[end]] == values_array[order[position]]:
            end += 1
        ranks[order[position:end]] = (position + 1 + end) / 2.0
        position = end
    return ranks


def spearman_tie_aware(actual: Iterable[float], predicted: Iterable[float]) -> float | None:
    actual_array = np.asarray(list(actual), dtype=np.float64)
    predicted_array = np.asarray(list(predicted), dtype=np.float64)
    if len(actual_array) < 2 or np.ptp(actual_array) == 0 or np.ptp(predicted_array) == 0:
        return None
    return float(np.corrcoef(rankdata_average(actual_array), rankdata_average(predicted_array))[0, 1])


def tie_aware_weakest_set(values: dict[str, float], k: int) -> set[str]:
    """Return all phones tied at the kth-lowest boundary."""

    if not values:
        return set()
    ordered = sorted(values.values())
    threshold = ordered[min(max(k, 1), len(ordered)) - 1]
    return {key for key, value in values.items() if value <= threshold}


def evidence_decision(
    *,
    recording_available: bool = True,
    audio_valid: bool = True,
    usable_speech_seconds: float | None = None,
    silence_ratio: float | None = None,
    alignment_status: str = "valid_boundary",
    features_available: bool = True,
    model_available: bool = True,
    schema_compatible: bool = True,
    phoneme_supported: bool = True,
    observation_count: int = 0,
    interval_width: float | None = None,
    model_validation_status: str = "weak",
    max_interval_width: float = MAX_EDUCATIONAL_INTERVAL_WIDTH,
    min_observations: int = MIN_PERSONAL_PHONEME_OBSERVATIONS,
) -> dict[str, Any]:
    """Return a conservative structured evidence decision.

    Numeric thresholds are explicit research/engineering policy values. They
    are not universal pronunciation truths and must be revalidated before any
    production integration.
    """

    if not recording_available:
        return {"status": EvidenceStatus.PROCESSING_FAILED.value, "reason": "Recording is missing"}
    if not audio_valid:
        return {"status": EvidenceStatus.PROCESSING_FAILED.value, "reason": "Recording is corrupt or unsupported"}
    if alignment_status not in {"valid_boundary", "validated"}:
        return {"status": EvidenceStatus.PROCESSING_FAILED.value, "reason": "Phoneme alignment failed or contains invalid segments"}
    if not features_available:
        return {"status": EvidenceStatus.PROCESSING_FAILED.value, "reason": "Required acoustic features are missing"}
    if not model_available:
        return {"status": EvidenceStatus.UNSUPPORTED.value, "reason": "Validated pronunciation model artifact is unavailable"}
    if not schema_compatible:
        return {"status": EvidenceStatus.UNSUPPORTED.value, "reason": "Model and feature schema are incompatible"}
    if not phoneme_supported:
        return {"status": EvidenceStatus.UNSUPPORTED.value, "reason": "This phoneme is not supported by the research catalogue"}
    reasons: list[str] = []
    if observation_count < min_observations:
        reasons.append(f"Fewer than {min_observations} reliable observations")
    if interval_width is None:
        reasons.append("A calibrated score interval is unavailable")
    elif interval_width > max_interval_width:
        reasons.append("The calibrated score interval is too wide for educational precision")
    if usable_speech_seconds is not None and usable_speech_seconds <= 0:
        reasons.append("No usable speech was detected")
    if silence_ratio is not None and silence_ratio >= 0.90:
        reasons.append("The recording contains excessive silence")
    if model_validation_status.lower() != "strong":
        reasons.append("Validation evidence is weak for an individual pronunciation claim")
    if reasons:
        return {"status": EvidenceStatus.NOT_ENOUGH_EVIDENCE.value, "reason": "; ".join(reasons)}
    return {"status": EvidenceStatus.AVAILABLE.value, "reason": "Calibrated evidence passed the research policy gates"}


_PRACTICE_WORDS = {
    "AA": ["father", "calm", "palm"], "AE": ["cat", "map", "academic"], "AH": ["cup", "luck", "study"],
    "AO": ["thought", "law", "talk"], "AW": ["house", "power", "allow"], "AY": ["time", "idea", "practice"],
    "B": ["book", "able", "lab"], "CH": ["chair", "teacher", "nature"], "D": ["day", "reading", "mind"],
    "DH": ["this", "weather", "breathe"], "EH": ["bed", "better", "essay"], "ER": ["learn", "early", "word"],
    "EY": ["day", "paper", "training"], "F": ["fine", "coffee", "life"], "G": ["go", "again", "language"],
    "HH": ["home", "ahead", "help"], "IH": ["sit", "listen", "little"], "IY": ["see", "reading", "easy"],
    "JH": ["job", "usually", "bridge"], "K": ["key", "academic", "speak"], "L": ["learn", "lesson", "all"],
    "M": ["make", "grammar", "time"], "N": ["name", "English", "learn"], "NG": ["sing", "English", "learning"],
    "OW": ["go", "open", "know"], "OY": ["boy", "choice", "enjoy"], "P": ["practice", "paper", "speak"],
    "R": ["read", "around", "correct"], "S": ["see", "lesson", "practice"], "SH": ["she", "short", "English"],
    "T": ["test", "writing", "student"], "TH": ["think", "three", "thank"], "UH": ["book", "good", "could"],
    "UW": ["food", "school", "new"], "V": ["very", "every", "improve"], "W": ["we", "word", "away"],
    "Y": ["yes", "use", "year"], "Z": ["zero", "easy", "these"], "ZH": ["measure", "vision", "usual"],
}

_IPA = {
    "AA": "/ɑː/", "AE": "/æ/", "AH": "/ʌ/", "AO": "/ɔː/", "AW": "/aʊ/", "AY": "/aɪ/", "B": "/b/", "CH": "/tʃ/",
    "D": "/d/", "DH": "/ð/", "EH": "/e/", "ER": "/ɜːr/", "EY": "/eɪ/", "F": "/f/", "G": "/ɡ/", "HH": "/h/",
    "IH": "/ɪ/", "IY": "/iː/", "JH": "/dʒ/", "K": "/k/", "L": "/l/", "M": "/m/", "N": "/n/", "NG": "/ŋ/",
    "OW": "/oʊ/", "OY": "/ɔɪ/", "P": "/p/", "R": "/r/", "S": "/s/", "SH": "/ʃ/", "T": "/t/", "TH": "/θ/ or /ð/",
    "UH": "/ʊ/", "UW": "/uː/", "V": "/v/", "W": "/w/", "Y": "/j/", "Z": "/z/", "ZH": "/ʒ/",
}

_CONTRASTS = {
    "AA": ["AH"], "AE": ["EH"], "AH": ["AA"], "AO": ["OW"], "AW": ["AY"], "AY": ["AW"], "B": ["P"], "CH": ["SH"],
    "D": ["T"], "DH": ["TH"], "EH": ["AE"], "ER": ["AH"], "EY": ["EH"], "F": ["V"], "G": ["K"], "HH": ["W"],
    "IH": ["IY"], "IY": ["IH"], "JH": ["CH"], "K": ["G"], "L": ["R"], "M": ["N"], "N": ["M"], "NG": ["N"],
    "OW": ["AO"], "OY": ["AW"], "P": ["B"], "R": ["L"], "S": ["Z"], "SH": ["CH"], "T": ["D"], "TH": ["DH"],
    "UH": ["UW"], "UW": ["UH"], "V": ["F"], "W": ["HH"], "Y": ["IY"], "Z": ["S"], "ZH": ["SH"],
}


def _guidance(phone: str) -> str:
    if phone in {"B", "D", "G", "K", "P", "T"}:
        return "Make a brief mouth closure, then release the sound cleanly without adding an extra vowel."
    if phone in {"F", "V", "S", "Z", "SH", "ZH", "TH", "DH"}:
        return "Keep a narrow airflow channel; for the voiced sound, let the vocal folds vibrate."
    if phone in {"M", "N", "NG"}:
        return "Keep the airflow resonating through the nose while the mouth follows the sound's place."
    if phone in {"CH", "JH"}:
        return "Begin with a short stop and release directly into the fricative part of the sound."
    if phone in {"L", "R", "W", "Y", "HH"}:
        return "Keep the airflow moving and avoid inserting a separate vowel before or after the target sound."
    if phone in {"AA", "AE", "AH", "AO", "AW", "AY", "EH", "ER", "EY", "IH", "IY", "OW", "OY", "UH", "UW"}:
        return "Hold the vowel steadily, keep the jaw and tongue position consistent, and avoid sliding into a different vowel."
    return "Say the sound clearly in the practice words and compare it with the contrasting sound."


def build_practice_catalogue() -> list[dict[str, Any]]:
    catalogue: list[dict[str, Any]] = []
    for phone, words in sorted(_PRACTICE_WORDS.items()):
        catalogue.append(
            {
                "phoneme": phone,
                "ipa": _IPA[phone],
                "guidance": _guidance(phone),
                "practice_words": words,
                "practice_sentence": f"I can say {words[0]}, {words[1]}, and {words[2]} clearly in a complete sentence.",
                "contrasting_sounds": _CONTRASTS.get(phone, []),
                "reference_audio_support": "not bundled; use only an authorized reference recording",
                "content_status": "original_editorial_practice_content",
            }
        )
    return catalogue
