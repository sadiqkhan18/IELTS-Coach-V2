"""Bounded Wav2Vec2 runtime for research-only pronunciation evidence."""

from __future__ import annotations

from functools import lru_cache
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import queue
import shutil
import subprocess
import tempfile
from threading import Lock, Thread
from typing import Any
from uuid import uuid4

from app.config import get_settings


class Wav2Vec2RuntimeError(RuntimeError):
    """Raised when the optional local Wav2Vec2 runtime cannot provide evidence."""


def _repo_root() -> Path:
    return Path(__file__).resolve().parents[3]


def _resolve_configured_path(value: str) -> Path | None:
    if not value.strip():
        return None
    path = Path(value.strip())
    if not path.is_absolute():
        path = _repo_root() / path
    return path.resolve()


def _model_path() -> Path | None:
    return _resolve_configured_path(get_settings().wav2vec2_model_path)


def _python_path() -> str:
    configured = _resolve_configured_path(get_settings().wav2vec2_python)
    if configured and configured.is_file():
        return str(configured)
    return os.environ.get("PYTHON", "python")


def _manifest_path() -> Path | None:
    directory = _resolve_configured_path(get_settings().pronunciation_model_directory)
    if directory is None:
        return None
    return directory / "model_manifest.json"


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _read_manifest() -> dict[str, Any]:
    path = _manifest_path()
    if path is None or not path.is_file():
        return {}
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def _artifact_verified() -> tuple[bool, str]:
    manifest = _read_manifest()
    directory = _resolve_configured_path(get_settings().pronunciation_model_directory)
    if directory is None:
        return False, "PRONUNCIATION_MODEL_DIRECTORY is not configured"
    model_path = directory / get_settings().pronunciation_model_file
    if not model_path.is_file():
        return False, "the versioned pronunciation model artifact is not present"
    if not manifest:
        return False, "the pronunciation model manifest is missing or invalid"
    if manifest.get("production_activation") is True or manifest.get("research_only") is not True:
        return False, "the pronunciation artifact has an invalid activation policy"
    expected = str(manifest.get("model_sha256") or "")
    if not expected or _sha256(model_path) != expected:
        return False, "the pronunciation model hash does not match its manifest"
    return True, ""


@lru_cache(maxsize=1)
def _probe_helper_dependencies() -> tuple[bool, str]:
    python = _python_path()
    try:
        result = subprocess.run([python, "-c", "import torch, transformers, soundfile, scipy"], capture_output=True, text=True, shell=False, timeout=30, check=False)
    except (OSError, subprocess.TimeoutExpired) as exc:
        return False, f"configured Wav2Vec2 Python could not be probed: {exc}"
    if result.returncode != 0:
        return False, "configured Wav2Vec2 Python is missing torch, transformers, soundfile, or scipy"
    return True, ""


def status() -> dict[str, Any]:
    """Return capability evidence without loading the backbone or model."""

    settings = get_settings()
    current_packages = {name: importlib.util.find_spec(name) is not None for name in ("torch", "transformers", "soundfile")}
    model_path = _model_path()
    checkpoint_files = {
        "config.json": bool(model_path and (model_path / "config.json").is_file()),
        "preprocessor_config.json": bool(model_path and (model_path / "preprocessor_config.json").is_file()),
        "pytorch_model.bin": bool(model_path and (model_path / "pytorch_model.bin").is_file()),
    }
    checkpoint_available = all(checkpoint_files.values())
    helper_dependencies, helper_message = _probe_helper_dependencies() if checkpoint_available else (False, "local Wav2Vec2 checkpoint is incomplete")
    artifact_verified, artifact_message = _artifact_verified()
    live_inference_available = bool(checkpoint_available and helper_dependencies and artifact_verified)
    if live_inference_available:
        message = "Wav2Vec2 + the versioned pronunciation artifact are available for research-only native phone evidence. This does not prove pronunciation correctness or assign an IELTS band."
    elif not checkpoint_available:
        message = "Live Wav2Vec2 inference is unavailable because the configured local checkpoint is incomplete."
    elif not helper_dependencies:
        message = helper_message
    else:
        message = f"Wav2Vec2 can extract embeddings, but the pronunciation artifact is not usable: {artifact_message}."
    manifest = _read_manifest()
    return {
        "dependency_available": helper_dependencies,
        "dependencies": {**current_packages, "configured_worker": helper_dependencies},
        "python": _python_path(),
        "checkpoint_path": str(model_path) if model_path else None,
        "checkpoint_files": checkpoint_files,
        "checkpoint_available": checkpoint_available,
        "artifact_manifest": str(_manifest_path()) if _manifest_path() else None,
        "artifact_configured": bool(manifest),
        "artifact_verified": artifact_verified,
        "artifact_model_version": manifest.get("model_version"),
        "artifact_model_sha256": manifest.get("model_sha256"),
        "backbone": manifest.get("backbone", "facebook/wav2vec2-base-960h"),
        "revision": settings.wav2vec2_revision or manifest.get("backbone_revision"),
        "sampling_rate_hz": manifest.get("sampling_rate_hz", 16_000),
        "layer": settings.wav2vec2_layer,
        "embedding_dimensions": manifest.get("embedding_dimensions", 768),
        "production_activation": bool(manifest.get("production_activation", False)),
        "live_inference_available": live_inference_available,
        "phoneme_evidence_available": live_inference_available,
        "phoneme_correctness_available": False,
        "message": message,
    }


def _readline_with_timeout(stream: Any, timeout: int) -> str:
    result: queue.Queue[str] = queue.Queue(maxsize=1)

    def read() -> None:
        try:
            result.put(stream.readline())
        except Exception:
            result.put("")

    Thread(target=read, daemon=True).start()
    try:
        return result.get(timeout=timeout)
    except queue.Empty as exc:
        raise Wav2Vec2RuntimeError("Wav2Vec2 worker exceeded its configured timeout") from exc


class _Wav2Vec2Worker:
    def __init__(self) -> None:
        self._process: subprocess.Popen[str] | None = None
        self._lock = Lock()

    def _stop(self) -> None:
        process = self._process
        self._process = None
        if process is None:
            return
        try:
            if process.poll() is None:
                process.kill()
            process.wait(timeout=5)
        except (OSError, subprocess.TimeoutExpired):
            pass

    def _start(self) -> subprocess.Popen[str]:
        model_path = _model_path()
        if model_path is None or not model_path.is_dir():
            raise Wav2Vec2RuntimeError("WAV2VEC2_MODEL_PATH is not configured or does not exist")
        script = _repo_root() / "scripts" / "wav2vec2_embedding_worker.py"
        process = subprocess.Popen([_python_path(), str(script), "--model", str(model_path)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, encoding="utf-8", bufsize=1, shell=False)
        self._process = process
        try:
            line = _readline_with_timeout(process.stdout, get_settings().wav2vec2_timeout_seconds)  # type: ignore[arg-type]
            ready = json.loads(line or "{}")
        except (json.JSONDecodeError, Wav2Vec2RuntimeError) as exc:
            self._stop()
            raise Wav2Vec2RuntimeError("Wav2Vec2 worker did not initialize") from exc
        if not ready.get("ready"):
            self._stop()
            raise Wav2Vec2RuntimeError(str(ready.get("error") or "Wav2Vec2 worker did not initialize")[:500])
        return process

    def request(self, audio_path: Path, segments: list[dict[str, float]]) -> dict[str, Any]:
        with self._lock:
            if self._process is None or self._process.poll() is not None:
                self._stop()
                self._process = self._start()
            process = self._process
            if process.stdin is None or process.stdout is None:
                self._stop()
                raise Wav2Vec2RuntimeError("Wav2Vec2 worker pipes are unavailable")
            payload = {"id": uuid4().hex, "audio_path": str(audio_path), "segments": segments, "layer": get_settings().wav2vec2_layer}
            try:
                process.stdin.write(json.dumps(payload) + "\n")
                process.stdin.flush()
                line = _readline_with_timeout(process.stdout, get_settings().wav2vec2_timeout_seconds)
                result = json.loads(line or "{}")
            except (BrokenPipeError, OSError, json.JSONDecodeError, Wav2Vec2RuntimeError) as exc:
                self._stop()
                raise Wav2Vec2RuntimeError("Wav2Vec2 worker failed while extracting embeddings") from exc
            if result.get("error"):
                raise Wav2Vec2RuntimeError(str(result["error"])[:500])
            return result


_worker = _Wav2Vec2Worker()


def _wav_path(audio_path: Path) -> tuple[Path, tempfile.TemporaryDirectory[str] | None]:
    if audio_path.suffix.lower() == ".wav":
        return audio_path, None
    converter = shutil.which("ffmpeg")
    if not converter:
        raise Wav2Vec2RuntimeError("ffmpeg is required to normalize non-WAV audio for Wav2Vec2")
    temporary_directory = tempfile.TemporaryDirectory(prefix="ielts-coach-wav2vec2-")
    target = Path(temporary_directory.name) / "audio.wav"
    try:
        result = subprocess.run([converter, "-y", "-i", str(audio_path), "-ac", "1", "-ar", "16000", str(target)], capture_output=True, text=True, shell=False, timeout=get_settings().wav2vec2_timeout_seconds, check=False)
    except subprocess.TimeoutExpired as exc:
        temporary_directory.cleanup()
        raise Wav2Vec2RuntimeError("Audio normalization exceeded the Wav2Vec2 timeout") from exc
    if result.returncode != 0 or not target.is_file():
        temporary_directory.cleanup()
        raise Wav2Vec2RuntimeError("The recording could not be normalized to 16 kHz mono WAV")
    return target, temporary_directory


def extract_segment_embeddings(audio_path: Path, segments: list[dict[str, float]]) -> dict[str, Any]:
    """Extract one mean-pooled layer-6 vector per validated phone segment."""

    if not audio_path.is_file() or not segments:
        raise Wav2Vec2RuntimeError("A recording and at least one positive phone segment are required")
    capability = status()
    if not capability.get("live_inference_available"):
        raise Wav2Vec2RuntimeError(str(capability.get("message")))
    normalized, temporary_directory = _wav_path(audio_path)
    try:
        return _worker.request(normalized, segments)
    finally:
        if temporary_directory is not None:
            temporary_directory.cleanup()


@lru_cache(maxsize=1)
def _load_prediction_model() -> Any:
    verified, reason = _artifact_verified()
    if not verified:
        raise Wav2Vec2RuntimeError(f"Pronunciation artifact is unavailable: {reason}")
    try:
        import joblib
    except ImportError as exc:
        raise Wav2Vec2RuntimeError("joblib is required for the versioned pronunciation artifact") from exc
    directory = _resolve_configured_path(get_settings().pronunciation_model_directory)
    assert directory is not None
    try:
        return joblib.load(directory / get_settings().pronunciation_model_file)
    except Exception as exc:
        raise Wav2Vec2RuntimeError("The versioned pronunciation artifact could not be loaded safely") from exc


def predict_native_phone(embedding: list[float], phone: str, duration_seconds: float) -> float:
    """Return a native 0–2 research prediction; never an IELTS band."""

    import numpy as np
    import pandas as pd

    if len(embedding) != 768:
        raise Wav2Vec2RuntimeError("Wav2Vec2 embedding must contain 768 values")
    if not all(np.isfinite(float(value)) for value in embedding):
        raise Wav2Vec2RuntimeError("Wav2Vec2 embedding contains a non-finite value")
    frame = pd.DataFrame([{
        **{f"embedding_{index:03d}": float(value) for index, value in enumerate(embedding)},
        "duration_seconds": float(duration_seconds),
        "phone": str(phone).strip().upper(),
    }])
    prediction = float(_load_prediction_model().predict(frame)[0])
    return round(float(np.clip(prediction, 0.0, 2.0)), 4)


def score_phone_segments(audio_path: Path, phones: list[dict[str, object]]) -> dict[str, Any]:
    """Attach research predictions to MFA phone boundaries with explicit gates."""

    usable = [
        {"label": str(item.get("label", "")).strip(), "start": float(item.get("start", 0.0)), "end": float(item.get("end", 0.0))}
        for item in phones
        if str(item.get("label", "")).strip().lower() not in {"", "sil", "sp", "spn", "<eps>"}
        and float(item.get("end", 0.0)) > float(item.get("start", 0.0))
    ]
    if not usable:
        raise Wav2Vec2RuntimeError("MFA did not return usable voiced phone boundaries")
    extracted = extract_segment_embeddings(audio_path, [{"start": item["start"], "end": item["end"]} for item in usable])
    scored: list[dict[str, Any]] = []
    for item, vector in zip(usable, extracted.get("segments", []), strict=True):
        scored.append({
            **item,
            "frame_count": vector.get("frame_count"),
            "native_prediction_0_to_2": predict_native_phone(vector["embedding"], str(item["label"]), float(item["end"] - item["start"])),
            "evidence_status": "RESEARCH_ONLY_NOT_ENOUGH_EVIDENCE",
        })
    return {
        "method": "mfa_boundaries_plus_wav2vec2_layer6_research_model",
        "phoneme_level": True,
        "phoneme_evidence_available": True,
        "phoneme_correctness_available": False,
        "assessment_status": "NOT_ENOUGH_EVIDENCE",
        "native_score_scale": [0.0, 2.0],
        "phones": scored,
        "message": "MFA boundaries and Wav2Vec2 native predictions are available as research evidence only. They are not verified pronunciation errors, IELTS criterion scores, or an official band.",
    }
