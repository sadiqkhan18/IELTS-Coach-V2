"""Safe local audio intake for speech processing endpoints."""

from __future__ import annotations

from pathlib import Path
from tempfile import NamedTemporaryFile

from fastapi import UploadFile


class AudioInputError(ValueError):
    """Raised when an uploaded audio file is not suitable for processing."""


ALLOWED_AUDIO_SUFFIXES = {".webm", ".wav", ".mp3", ".m4a", ".ogg", ".mp4", ".mpeg"}
MAX_AUDIO_BYTES = 25 * 1024 * 1024


def _audio_suffix(file: UploadFile) -> str:
    suffix = Path(file.filename or "audio.webm").suffix.lower() or ".webm"
    if suffix not in ALLOWED_AUDIO_SUFFIXES:
        raise AudioInputError("Unsupported audio format. Use WebM, WAV, MP3, M4A, OGG, or MP4.")
    return suffix


async def save_audio_upload(file: UploadFile) -> Path:
    """Persist an upload to a temporary file with a bounded size."""

    suffix = _audio_suffix(file)
    temporary_path: Path | None = None
    total_bytes = 0
    try:
        with NamedTemporaryFile(prefix="ielts-coach-audio-", suffix=suffix, delete=False) as temporary_file:
            temporary_path = Path(temporary_file.name)
            while chunk := await file.read(1024 * 1024):
                total_bytes += len(chunk)
                if total_bytes > MAX_AUDIO_BYTES:
                    raise AudioInputError("Audio file is too large. The maximum size is 25 MB.")
                temporary_file.write(chunk)
        if total_bytes == 0:
            raise AudioInputError("The uploaded audio file is empty.")
        return temporary_path
    except Exception:
        if temporary_path and temporary_path.exists():
            temporary_path.unlink()
        raise
