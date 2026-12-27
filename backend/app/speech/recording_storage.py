"""Private, authenticated storage for accepted speaking recordings."""

from __future__ import annotations

import shutil
from pathlib import Path
from uuid import uuid4

from app.config import get_settings


def storage_root() -> Path:
    configured = Path(get_settings().speech_recording_directory)
    return configured if configured.is_absolute() else Path(__file__).resolve().parents[3] / configured


def persist_recording(source: Path, user_id: int) -> str:
    suffix = source.suffix.lower() if source.suffix else ".audio"
    user_root = storage_root() / str(user_id)
    user_root.mkdir(parents=True, exist_ok=True)
    relative_path = Path(str(user_id)) / f"{uuid4().hex}{suffix}"
    shutil.copy2(source, storage_root() / relative_path)
    return relative_path.as_posix()


def resolve_recording(relative_path: str, user_id: int) -> Path | None:
    root = storage_root().resolve()
    candidate = (root / relative_path).resolve()
    user_root = (root / str(user_id)).resolve()
    if user_root not in candidate.parents or not candidate.is_file():
        return None
    return candidate
