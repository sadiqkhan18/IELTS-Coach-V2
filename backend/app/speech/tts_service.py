"""Optional local Piper text-to-speech service."""

from __future__ import annotations

import shutil
import subprocess
from pathlib import Path

from app.config import get_settings
from app.speech.stt_service import SpeechServiceError


class PiperTTSService:
    """Synthesize speech through an explicitly installed Piper executable/voice."""

    def __init__(self) -> None:
        self.settings = get_settings()

    def status(self) -> dict[str, object]:
        executable = shutil.which(self.settings.piper_executable)
        return {
            "configured": bool(self.settings.piper_model_path),
            "executable_available": executable is not None,
            "executable": executable or self.settings.piper_executable,
            "model_path": self.settings.piper_model_path or None,
        }

    def synthesize(self, text: str, output_path: Path) -> Path:
        if not self.settings.piper_model_path:
            raise SpeechServiceError("PIPER_MODEL_PATH is not configured")
        if not Path(self.settings.piper_model_path).exists():
            raise SpeechServiceError(f"Piper model path does not exist: {self.settings.piper_model_path}")
        if shutil.which(self.settings.piper_executable) is None:
            raise SpeechServiceError(f"Piper executable not found: {self.settings.piper_executable}")
        result = subprocess.run(
            [self.settings.piper_executable, "--model", self.settings.piper_model_path, "--output_file", str(output_path)],
            input=text,
            capture_output=True,
            text=True,
            check=False,
        )
        if result.returncode != 0:
            raise SpeechServiceError(result.stderr.strip() or "Piper synthesis failed")
        return output_path

