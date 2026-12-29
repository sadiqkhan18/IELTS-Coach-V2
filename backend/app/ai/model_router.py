"""Provider selection boundary for AI services."""

from typing import Any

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


def generate_json_with_fallback(
    provider: OllamaService | GroqService,
    prompt: str,
    system_prompt: str | None = None,
    max_completion_tokens: int | None = None,
) -> tuple[dict[str, Any], OllamaService | GroqService, bool]:
    """Make one primary request and, only for Groq failures, one local retry.

    Provider selection, including the explicit cloud-consent boundary, happens
    before this helper is called. A Groq failure never triggers another Groq
    request, and local Ollama is never used to bypass that boundary.
    """

    try:
        if system_prompt is None and max_completion_tokens is None:
            parsed = provider.generate_json(prompt)
        else:
            parsed = provider.generate_json(prompt, system_prompt, max_completion_tokens)
        return parsed, provider, False
    except Exception as primary_error:
        if getattr(provider, "provider_name", "") != "groq":
            raise
        fallback = OllamaService()
        try:
            if system_prompt is None and max_completion_tokens is None:
                parsed = fallback.generate_json(prompt)
            else:
                parsed = fallback.generate_json(prompt, system_prompt, max_completion_tokens)
            return parsed, fallback, True
        except Exception:
            # Keep the original safe provider error; it contains no secret.
            raise primary_error

