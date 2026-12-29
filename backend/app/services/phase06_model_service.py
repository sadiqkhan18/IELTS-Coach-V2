"""Lazy, hash-verified access to the supplied Phase 06 research archives.

The artifacts are never loaded while rendering lightweight pages. Loading is
explicitly limited to research inference methods, and every response remains
research-only because the supplied manifests disable production activation.
"""

from __future__ import annotations

from functools import lru_cache
import hashlib
import json
from pathlib import Path
import re
from uuid import uuid4
from time import perf_counter
from typing import Any

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS


class Phase06ModelRuntimeError(RuntimeError):
    """Raised when a verified research artifact cannot be loaded safely."""


_loaded_models: set[str] = set()


def _root() -> Path:
    raw = __import__("os").environ.get("PHASE06_MODEL_ROOT", "")
    configured = Path(raw) if raw else None
    if configured is not None and configured.exists():
        return configured
    return Path(__file__).resolve().parents[3] / "storage" / "models" / "phase06_runtime"


def _manifest(name: str) -> dict[str, Any]:
    path = _root() / name / "model_manifest.json"
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}


def _verified_model_path(name: str, filename: str) -> Path:
    directory = _root() / name
    path = directory / filename
    manifest = _manifest(name)
    if not path.is_file() or not manifest:
        raise FileNotFoundError(f"Phase 06 {name} model artifact is unavailable")
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if digest != manifest.get("model_sha256"):
        raise ValueError(f"Phase 06 {name} model hash does not match its manifest")
    if not bool(manifest.get("research_only", True)) or bool(manifest.get("production_activation", False)):
        raise ValueError(f"Phase 06 {name} activation policy is invalid")
    return path


def _compatibility_shim() -> None:
    """Restore a removed sklearn 1.6 pickle symbol without changing sklearn."""

    try:
        import sklearn.compose._column_transformer as column_transformer
        if not hasattr(column_transformer, "_RemainderColsList"):
            class _RemainderColsList(list):
                pass
            column_transformer._RemainderColsList = _RemainderColsList
    except ImportError:
        return


@lru_cache(maxsize=3)
def _load(name: str) -> Any:
    _compatibility_shim()
    try:
        import joblib
    except Exception as exc:  # pragma: no cover - depends on the host runtime
        raise Phase06ModelRuntimeError(f"Phase 06 {name} model dependency is unavailable") from exc
    filenames = {"early_warning": "early_warning_model.joblib", "pronunciation": "pronunciation_model.joblib", "writing": "writing_model.joblib"}
    artifact_path = _verified_model_path(name, filenames[name])
    try:
        model = joblib.load(artifact_path)
    except Exception as exc:  # pragma: no cover - exact exception varies by broken artifact
        raise Phase06ModelRuntimeError(f"Phase 06 {name} model could not be loaded safely") from exc
    # The Colab artifacts use parallel workers. Keep local inference bounded on
    # the Windows laptop and avoid spawning a worker pool per request.
    if hasattr(model, "n_jobs"):
        model.n_jobs = 1
    for step in getattr(model, "named_steps", {}).values():
        if hasattr(step, "n_jobs"):
            step.n_jobs = 1
    _loaded_models.add(name)
    return model


def manifest_status() -> dict[str, Any]:
    result: dict[str, Any] = {}
    for name in ("early_warning", "pronunciation", "writing"):
        manifest = _manifest(name)
        model_file = {"early_warning": "early_warning_model.joblib", "pronunciation": "pronunciation_model.joblib", "writing": "writing_model.joblib"}[name]
        path = _root() / name / model_file
        result[name] = {"available": path.is_file(), "hash_verified": False, "loaded": name in _loaded_models, "research_only": bool(manifest.get("research_only", True)), "production_activation": bool(manifest.get("production_activation", False)), "model_version": manifest.get("model_version"), "manifest": manifest}
        if path.is_file() and manifest:
            result[name]["hash_verified"] = hashlib.sha256(path.read_bytes()).hexdigest() == manifest.get("model_sha256")
    return result


def _execution_metadata(name: str, manifest: dict[str, Any], started: float) -> dict[str, Any]:
    """Return non-sensitive metadata for tracing one authenticated inference."""

    return {
        "execution_id": f"phase06-{uuid4().hex}",
        "artifact_sha256": manifest.get("model_sha256"),
        "inference_latency_ms": round((perf_counter() - started) * 1000, 3),
    }


def infer_early_warning(features: dict[str, float]) -> dict[str, Any]:
    started = perf_counter()
    manifest = _manifest("early_warning")
    columns = list(manifest.get("features") or [])
    missing = [column for column in columns if column not in features]
    if missing:
        raise ValueError(f"Missing approved early-warning features: {missing}")
    extra = [column for column in features if column not in columns]
    if extra:
        raise ValueError(f"Unsupported early-warning features: {extra}")
    if not all(np.isfinite(float(features[column])) for column in columns):
        raise ValueError("Early-warning features must be finite numbers")
    frame = pd.DataFrame([{column: float(features[column]) for column in columns}], columns=columns)
    model = _load("early_warning")
    probability = float(model.predict_proba(frame)[0][1])
    prediction = int(model.predict(frame)[0])
    return {"model_identifier": "phase06.early_warning.random_forest", "research_only": True, "production_activation": False, "model_version": manifest.get("model_version"), "dataset": manifest.get("dataset"), "algorithm": "Random Forest Classifier", "input_source": "compatible OULAD 13-feature research vector", "prediction": prediction, "probability": round(probability, 6), "threshold": manifest.get("threshold"), **_execution_metadata("early_warning", manifest, started), "limitations": [str(manifest.get("limitation") or "OULAD outcomes are not IELTS outcomes."), "This vector is not mapped from the logged-in learner's IELTS activity."], "interpretation": "OULAD course-outcome research demonstration; not an IELTS learner risk prediction."}


def _writing_features(essay: str, question: str) -> dict[str, float | str]:
    words = re.findall(r"[A-Za-z]+(?:['’][A-Za-z]+)?", essay.lower())
    n = max(len(words), 1)
    unique = set(words)
    sentences = [part.strip() for part in re.split(r"[.!?]+", essay) if part.strip()]
    lengths = [len(re.findall(r"[A-Za-z]+", sentence)) for sentence in sentences]
    connectors = re.findall(r"\b(?:however|therefore|moreover|furthermore|although|because|consequently|nevertheless|for example|in addition|in conclusion)\b", essay.lower())
    question_words = set(re.findall(r"[a-z]+", question.lower())) - ENGLISH_STOP_WORDS
    essay_words = unique - ENGLISH_STOP_WORDS
    intersection = essay_words & question_words
    union = essay_words | question_words
    return {"essay_text": essay, "word_count": len(words), "sentence_count": len(sentences), "nonempty_line_count": sum(bool(line.strip()) for line in essay.splitlines()), "unique_word_count": len(unique), "avg_word_length": float(np.mean([len(word) for word in words])) if words else 0.0, "mean_sentence_length": float(np.mean(lengths)) if lengths else 0.0, "std_sentence_length": float(np.std(lengths)) if lengths else 0.0, "type_token_ratio": len(unique) / n, "root_ttr": len(unique) / np.sqrt(n), "long_word_ratio": sum(len(word) >= 7 for word in words) / n, "comma_per_100_words": essay.count(",") / n * 100, "punctuation_per_100_words": len(re.findall(r"[,.;:!?]", essay)) / n * 100, "connector_per_100_words": len(connectors) / n * 100, "prompt_term_coverage": len(intersection) / max(len(question_words), 1), "prompt_jaccard": len(intersection) / max(len(union), 1)}


def infer_writing(essay: str, question: str) -> dict[str, Any]:
    started = perf_counter()
    if len(re.findall(r"\b[\w'-]+\b", essay)) < 250:
        raise ValueError("The research model requires at least 250 words")
    model = _load("writing")
    prediction = float(model.predict(pd.DataFrame([_writing_features(essay, question)]))[0])
    manifest = _manifest("writing")
    return {"model_identifier": "phase06.writing.tfidf_ridge", "research_only": True, "production_activation": False, "model_version": manifest.get("model_version"), "dataset": manifest.get("dataset"), "algorithm": "TF-IDF + Ridge Regression", "input_source": "authenticated learner Task 2 draft", "task_type": "task2", "predicted_band": round(prediction * 2) / 2, "uncertainty_status": "NOT_VALIDATED", **_execution_metadata("writing", manifest, started), "limitations": [str(item) for item in manifest.get("limitations", [])[:4]], "interpretation": "Research estimate from the supplied labelled Task 2 corpus; not an official IELTS score and not used by live examiner scoring."}


def infer_pronunciation(embedding: list[float], base_phoneme: str, duration_seconds: float) -> dict[str, Any]:
    started = perf_counter()
    if len(embedding) != 768:
        raise ValueError("Pronunciation research inference requires the 768-value Wav2Vec2 embedding contract")
    if not all(np.isfinite(float(value)) for value in embedding):
        raise ValueError("Pronunciation embedding values must be finite numbers")
    if not base_phoneme.strip():
        raise ValueError("Pronunciation research inference requires a base phoneme")
    if not np.isfinite(float(duration_seconds)):
        raise ValueError("Pronunciation duration must be a finite number")
    model = _load("pronunciation")
    frame = pd.DataFrame([{**{f"audio_{index:03d}": float(value) for index, value in enumerate(embedding)}, "log_duration": float(np.log1p(max(duration_seconds, 0))), "base_phoneme": base_phoneme}])
    prediction = float(model.predict(frame)[0])
    manifest = _manifest("pronunciation")
    return {"model_identifier": "phase06.pronunciation.random_forest", "research_only": True, "production_activation": False, "model_version": manifest.get("model_version"), "dataset": manifest.get("dataset"), "algorithm": "Wav2Vec2 embeddings + Random Forest Regressor", "input_source": "precomputed Wav2Vec2 acoustic feature vector", "native_prediction_0_to_2": round(prediction, 6), "evidence_status": "NOT_ENOUGH_EVIDENCE", "score_range": None, **_execution_metadata("pronunciation", manifest, started), "limitations": ["The input is not live microphone-to-Wav2Vec2 inference.", "Personal weakest-phoneme ranking and calibrated score intervals remain disabled."], "interpretation": "Research inference from a supplied feature vector only; no personal pronunciation score or range is activated."}
