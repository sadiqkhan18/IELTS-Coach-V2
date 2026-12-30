"""Capability reporting for the optional Wav2Vec2 pronunciation runtime.

The research artifacts in this repository require a precomputed 768-value
embedding and are explicitly not activated for live scoring.  This module only
reports runtime capability; it never loads a model or deserializes an archive.
"""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path
from typing import Any


def _repo_root() -> Path:
    return Path(__file__).resolve().parents[3]


def status() -> dict[str, Any]:
    """Return evidence about live Wav2Vec2 support without model activation."""

    packages = {
        name: importlib.util.find_spec(name) is not None
        for name in ("torch", "transformers", "torchaudio", "soundfile")
    }
    manifest_path = _repo_root() / "storage" / "models" / "phase06_runtime" / "pronunciation" / "model_manifest.json"
    manifest: dict[str, Any] = {}
    if manifest_path.is_file():
        try:
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            manifest = {}
    dependency_available = bool(packages["torch"] and packages["transformers"] and packages["torchaudio"])
    production_activation = bool(manifest.get("production_activation", False))
    live_inference_available = dependency_available and production_activation
    if live_inference_available:
        message = "Wav2Vec2 dependencies and a production-enabled artifact are available."
    elif not dependency_available:
        missing = [name for name, available in packages.items() if not available]
        message = f"Live Wav2Vec2 inference is unavailable; missing runtime dependencies: {', '.join(missing)}."
    else:
        message = "Wav2Vec2 dependencies are present, but the pronunciation artifact is research-only and production activation is disabled."
    return {
        "dependency_available": dependency_available,
        "dependencies": packages,
        "artifact_manifest": str(manifest_path),
        "artifact_configured": manifest_path.is_file(),
        "production_activation": production_activation,
        "live_inference_available": live_inference_available,
        "phoneme_correctness_available": live_inference_available,
        "message": message,
    }
