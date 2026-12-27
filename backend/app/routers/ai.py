"""AI provider diagnostics without model downloads or secret exposure."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.model_router import get_model_provider
from app.ai.groq_service import GroqService
from app.ai.rag_service import get_rag_service
from app.config import get_settings
from app.database.session import get_db
from app.models.cloud_ai_usage import CloudAIUsage
from app.models.user import User
from app.schemas.ai import AIStatus, CloudQuotaStatus
from app.services.cloud_consent import has_cloud_ai_consent
from app.services.security import get_current_user

router = APIRouter(prefix="/ai", tags=["ai"])


@router.get("/status", response_model=AIStatus)
def ai_status() -> AIStatus:
    settings = get_settings()
    provider = get_model_provider()
    provider_status = provider.status()
    groq_status = GroqService().status() if settings.groq_enabled else {
        "configured": bool(settings.groq_api_key and settings.groq_llm_model),
        "api_available": False,
        "model_available": False,
        "models": [],
    }
    try:
        rag_chunks = int(get_rag_service().stats()["chunks"])
        rag_available = True
    except Exception:
        rag_chunks = 0
        rag_available = False
    return AIStatus(
        provider="ollama",
        model=settings.ollama_model,
        preferred_provider="groq" if settings.groq_enabled else "ollama",
        groq_enabled=settings.groq_enabled,
        groq_configured=bool(settings.groq_api_key and settings.groq_llm_model),
        groq_api_available=bool(groq_status["api_available"]),
        groq_model=settings.groq_llm_model,
        groq_model_available=bool(groq_status["model_available"]),
        groq_installed_models=list(groq_status.get("models", [])),
        ollama_configured=bool(settings.ollama_base_url and settings.ollama_model),
        ollama_server_available=bool(provider_status["server_available"]),
        ollama_model_available=bool(provider_status["model_available"]),
        ollama_version=provider_status.get("version"),
        installed_models=list(provider_status.get("models", [])),
        fallback_available=True,
        rag_available=rag_available,
        rag_chunks=rag_chunks,
    )


@router.get("/quota", response_model=CloudQuotaStatus)
def cloud_quota_status(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CloudQuotaStatus:
    settings = get_settings()
    usage_date = datetime.now(timezone.utc).date()
    usage = db.scalar(
        select(CloudAIUsage).where(CloudAIUsage.user_id == current_user.id, CloudAIUsage.usage_date == usage_date)
    )
    return CloudQuotaStatus(
        enabled=bool(settings.groq_enabled and settings.groq_api_key),
        consented=has_cloud_ai_consent(db, current_user.id),
        usage_date=usage_date.isoformat(),
        request_count=usage.request_count if usage else 0,
        request_limit=settings.groq_daily_user_request_limit,
        audio_seconds=round(usage.audio_seconds, 3) if usage else 0.0,
        audio_seconds_limit=settings.groq_daily_user_audio_seconds_limit,
    )
