"""Provider selection boundary for AI services."""

from app.ai.groq_service import GroqService
from app.ai.ollama_service import OllamaService
from app.config import get_settings


def get_model_provider(cloud_consent: bool = False) -> OllamaService | GroqService:
    """Return the configured primary provider.

    Keeping selection here allows another provider to be introduced later
    without changing evaluation or API route code.
    """

    settings = get_settings()
    if settings.groq_enabled and cloud_consent and settings.groq_api_key:
        return GroqService()
    return OllamaService()

