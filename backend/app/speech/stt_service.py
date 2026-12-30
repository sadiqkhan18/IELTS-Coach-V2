"""Optional local Whisper speech-to-text service."""

from __future__ import annotations

import asyncio
from pathlib import Path
from threading import BoundedSemaphore, Lock
from typing import Any

from app.config import get_settings
from app.ai.groq_service import GroqError, GroqService


class SpeechServiceError(RuntimeError):
    """Raised when local speech-to-text is unavailable or misconfigured."""


class WhisperSTTService:
    """Lazy-load faster-whisper from an explicitly configured local model path."""

    _model_cache: dict[tuple[str, str, str], Any] = {}
    _model_lock = Lock()
    _inference_semaphores: dict[int, BoundedSemaphore] = {}

    def __init__(self) -> None:
        self.settings = get_settings()

    def _semaphore(self) -> BoundedSemaphore:
        limit = self.settings.speech_max_concurrency
        with self._model_lock:
            semaphore = self._inference_semaphores.get(limit)
            if semaphore is None:
                semaphore = BoundedSemaphore(limit)
                self._inference_semaphores[limit] = semaphore
            return semaphore

    def status(self) -> dict[str, object]:
        try:
            import faster_whisper  # noqa: F401

            dependency_available = True
        except ImportError:
            dependency_available = False
        return {
            "configured": bool(self.settings.whisper_model_path),
            "dependency_available": dependency_available,
            "model_path": self.settings.whisper_model_path or None,
            "device": self.settings.whisper_device,
            "compute_type": self.settings.whisper_compute_type,
        }

    def _load_model(self) -> Any:
        if not self.settings.whisper_model_path:
            raise SpeechServiceError("WHISPER_MODEL_PATH is not configured")
        model_path = Path(self.settings.whisper_model_path)
        if not model_path.exists():
            raise SpeechServiceError(f"Whisper model path does not exist: {model_path}")
        try:
            from faster_whisper import WhisperModel
        except ImportError as exc:
            raise SpeechServiceError("Install the optional speech dependencies from backend/requirements-speech.txt") from exc
        cache_key = (str(model_path.resolve()), self.settings.whisper_device, self.settings.whisper_compute_type)
        with self._model_lock:
            model = self._model_cache.get(cache_key)
            if model is None:
                model = WhisperModel(
                    str(model_path),
                    device=self.settings.whisper_device,
                    compute_type=self.settings.whisper_compute_type,
                )
                self._model_cache[cache_key] = model
        return model

    def transcribe(self, audio_path: Path, language: str = "en", cloud_consent: bool = False) -> dict[str, object]:
        if not audio_path.exists() or audio_path.stat().st_size == 0:
            raise SpeechServiceError("The uploaded audio file is empty or unavailable")
        cloud_error: GroqError | None = None
        if self.settings.groq_enabled and cloud_consent and self.settings.groq_api_key:
            try:
                return GroqService().transcribe(audio_path, language)
            except GroqError as exc:
                cloud_error = exc
        if cloud_error is not None and not self.settings.whisper_model_path:
            raise SpeechServiceError(
                "Groq Whisper was unavailable after cloud consent was granted "
                f"({cloud_error}); local fallback is unavailable because WHISPER_MODEL_PATH is not configured."
            ) from cloud_error
        if self.settings.groq_enabled and self.settings.groq_api_key and not cloud_consent and not self.settings.whisper_model_path:
            raise SpeechServiceError("Speech transcription needs cloud audio consent for Groq Whisper, or a local WHISPER_MODEL_PATH. Open Profile and Preferences to enable cloud audio processing.")
        model = self._load_model()
        semaphore = self._semaphore()
        if not semaphore.acquire(timeout=self.settings.speech_queue_timeout_seconds):
            raise SpeechServiceError("Speech processing is busy; please retry shortly")
        try:
            segments, info = model.transcribe(
                str(audio_path),
                language=language,
                vad_filter=True,
                word_timestamps=True,
            )
            segment_list = list(segments)
        finally:
            semaphore.release()
        text = " ".join(segment.text.strip() for segment in segment_list).strip()
        words: list[dict[str, object]] = []
        for segment in segment_list:
            for word in getattr(segment, "words", None) or []:
                word_text = getattr(word, "word", "").strip()
                if not word_text:
                    continue
                words.append(
                    {
                        "word": word_text,
                        "start": float(getattr(word, "start", 0.0) or 0.0),
                        "end": float(getattr(word, "end", 0.0) or 0.0),
                    }
                )
        if not text:
            raise SpeechServiceError("No speech detected in the recording")
        return {
            "text": text,
            "language": getattr(info, "language", language),
            "duration_seconds": getattr(info, "duration", None),
            "words": words,
            "provider": "faster_whisper",
        }

    async def transcribe_async(self, audio_path: Path, language: str = "en", cloud_consent: bool = False) -> dict[str, object]:
        """Use non-blocking HTTPX for cloud STT and a worker for local fallback."""

        if not audio_path.exists() or audio_path.stat().st_size == 0:
            raise SpeechServiceError("The uploaded audio file is empty or unavailable")
        if self.settings.groq_enabled and cloud_consent and self.settings.groq_api_key:
            try:
                return await GroqService().transcribe_async(audio_path, language)
            except GroqError as exc:
                if not self.settings.whisper_model_path:
                    raise SpeechServiceError(
                        "Groq Whisper was unavailable after cloud consent was granted "
                        f"({exc}); local fallback is unavailable because WHISPER_MODEL_PATH is not configured."
                    ) from exc
        if self.settings.groq_enabled and self.settings.groq_api_key and not cloud_consent and not self.settings.whisper_model_path:
            raise SpeechServiceError("Speech transcription needs cloud audio consent for Groq Whisper, or a local WHISPER_MODEL_PATH. Open Profile and Preferences to enable cloud audio processing.")
        return await asyncio.to_thread(self.transcribe, audio_path, language, False)

