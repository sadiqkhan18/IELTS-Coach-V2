"""Small, explicit quota guard for optional external AI requests."""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
import wave

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models.cloud_ai_usage import CloudAIUsage


class CloudQuotaExceeded(RuntimeError):
    """Raised before a cloud request when the configured free-tier guard is full."""

    retry_after_seconds = 24 * 60 * 60


def estimated_wav_seconds(audio_path: Path) -> float:
    """Return a duration only when the standard library can verify it safely."""

    try:
        with wave.open(str(audio_path), "rb") as audio:
            rate = audio.getframerate()
            return round(audio.getnframes() / rate, 3) if rate else 0.0
    except (OSError, wave.Error, ZeroDivisionError):
        return 0.0


def reserve_if_cloud_enabled(db: Session, user_id: int, cloud_consent: bool, audio_seconds: float = 0.0) -> CloudAIUsage | None:
    settings = get_settings()
    if not cloud_consent or not settings.groq_enabled or not settings.groq_api_key:
        return None
    return reserve_cloud_request(db, user_id, audio_seconds)


def reserve_cloud_request(db: Session, user_id: int, audio_seconds: float = 0.0) -> CloudAIUsage | None:
    """Reserve one cloud workflow request and record known audio duration.

    The guard is inactive when Groq is disabled. It intentionally counts a
    workflow before the provider call, so retries and rejected requests cannot
    bypass the local free-tier protection.
    """

    settings = get_settings()
    if not settings.groq_enabled:
        return None
    if db is None or not hasattr(db, "execute"):
        return None
    usage_date = datetime.now(timezone.utc).date()
    current = db.scalar(
        select(CloudAIUsage).where(CloudAIUsage.user_id == user_id, CloudAIUsage.usage_date == usage_date)
    )
    if current is None:
        current = CloudAIUsage(user_id=user_id, usage_date=usage_date)
        db.add(current)
        db.flush()
    global_count = db.scalar(
        select(func.coalesce(func.sum(CloudAIUsage.request_count), 0)).where(CloudAIUsage.usage_date == usage_date)
    ) or 0
    safe_audio_seconds = max(0.0, float(audio_seconds or 0.0))
    if current.request_count >= settings.groq_daily_user_request_limit:
        raise CloudQuotaExceeded("Your daily cloud-AI request limit has been reached; try again tomorrow.")
    if int(global_count) >= settings.groq_daily_global_request_limit:
        raise CloudQuotaExceeded("The application cloud-AI budget is currently full; try again tomorrow.")
    if current.audio_seconds + safe_audio_seconds > settings.groq_daily_user_audio_seconds_limit:
        raise CloudQuotaExceeded("Your daily cloud transcription limit has been reached; try again tomorrow.")
    current.request_count += 1
    current.audio_seconds += safe_audio_seconds
    current.last_request_at = datetime.now(timezone.utc)
    db.commit()
    return current
