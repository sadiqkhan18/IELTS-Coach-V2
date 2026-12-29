"""Provider selection boundary for AI services."""

from functools import lru_cache
from hashlib import sha256
from typing import Any

from app.ai.groq_service import GroqService
from app.ai.ollama_service import OllamaService
from app.config import get_settings


@lru_cache(maxsize=4)
def _ollama_provider(base_url: str, model: str) -> OllamaService:
    return OllamaService(base_url=base_url, model=model)


@lru_cache(maxsize=4)
def _groq_provider(base_url: str, model: str, key_fingerprint: str) -> GroqService:
    # The fingerprint keeps the cache correct without retaining the secret in
    # an lru_cache key or exposing it in diagnostics.
    del key_fingerprint
    return GroqService(base_url=base_url, model=model)


def get_model_provider(cloud_consent: bool = False) -> OllamaService | GroqService:
    """Return the configured primary provider.

    Keeping selection here allows another provider to be introduced later
    without changing evaluation or API route code.
    """

    settings = get_settings()
    if settings.groq_enabled and cloud_consent and settings.groq_api_key:
        fingerprint = sha256(settings.groq_api_key.encode("utf-8")).hexdigest()[:16]
        return _groq_provider(settings.groq_base_url, settings.groq_llm_model, fingerprint)
    return _ollama_provider(settings.ollama_base_url, settings.ollama_model)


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

