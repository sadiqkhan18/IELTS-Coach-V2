"""Small, provider-focused client for the local Ollama HTTP API."""

from __future__ import annotations

import json
import re
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from app.config import get_settings


class OllamaError(RuntimeError):
    """Raised when Ollama cannot provide a valid response."""


class OllamaService:
    """Generate structured output from the configured Ollama model.

    The client never pulls models. Model installation remains an explicit user
    action through the Ollama CLI.
    """

    provider_name = "ollama"

    def __init__(self, base_url: str | None = None, model: str | None = None) -> None:
        settings = get_settings()
        self.base_url = (base_url or settings.ollama_base_url).rstrip("/")
        self.model = model or settings.ollama_model

    def generate_json(self, prompt: str, system_prompt: str | None = None, max_completion_tokens: int | None = None) -> dict[str, Any]:
        if not self.base_url:
            raise OllamaError("OLLAMA_BASE_URL is not configured")

        settings = get_settings()
        request = Request(
            f"{self.base_url}/api/generate",
            data=json.dumps(
                {
                    "model": self.model,
                    "prompt": f"{system_prompt}\n\n{prompt}" if system_prompt else prompt,
                    "stream": False,
                    "format": "json",
                    "think": settings.ollama_think,
                    "keep_alive": "10m",
                    "options": {
                        "temperature": 0.2,
                        "num_predict": min(max_completion_tokens or settings.ollama_num_predict, settings.ollama_num_predict),
                    },
                }
            ).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urlopen(request, timeout=settings.ai_request_timeout_seconds) as response:
                raw_payload = response.read().decode("utf-8")
                if len(raw_payload) > settings.ai_max_response_chars * 2:
                    raise OllamaError("Ollama response exceeded the configured size limit")
                payload = json.loads(raw_payload)
        except (HTTPError, URLError, TimeoutError, OSError) as exc:
            raise OllamaError(f"Unable to reach Ollama at {self.base_url}") from exc

        raw_response = payload.get("response")
        if not isinstance(raw_response, str):
            raise OllamaError("Ollama returned no response text")
        if len(raw_response) > get_settings().ai_max_response_chars:
            raise OllamaError("Ollama response exceeded the configured size limit")
        return self._parse_json_response(raw_response)

    @staticmethod
    def _parse_json_response(raw_response: str) -> dict[str, Any]:
        """Remove Qwen thinking blocks and parse the JSON object safely."""

        cleaned = re.sub(r"<think>.*?</think>", "", raw_response, flags=re.IGNORECASE | re.DOTALL).strip()
        try:
            parsed = json.loads(cleaned)
        except json.JSONDecodeError:
            start = cleaned.find("{")
            end = cleaned.rfind("}")
            if start < 0 or end <= start:
                raise OllamaError("Ollama did not return a JSON object")
            try:
                parsed = json.loads(cleaned[start : end + 1])
            except json.JSONDecodeError as exc:
                raise OllamaError("Ollama returned malformed JSON") from exc
        if not isinstance(parsed, dict):
            raise OllamaError("Ollama JSON response must be an object")
        return parsed

    def check_connection(self) -> dict[str, Any]:
        """Check the Ollama server without downloading or loading a model."""

        request = Request(f"{self.base_url}/api/version", method="GET")
        try:
            with urlopen(request, timeout=5) as response:
                payload = json.loads(response.read().decode("utf-8"))
        except (HTTPError, URLError, TimeoutError, OSError) as exc:
            raise OllamaError(f"Unable to reach Ollama at {self.base_url}") from exc
        return payload if isinstance(payload, dict) else {"version": str(payload)}

    def list_models(self) -> list[str]:
        """Return locally installed model names without downloading anything."""

        if not self.base_url:
            raise OllamaError("OLLAMA_BASE_URL is not configured")
        request = Request(f"{self.base_url}/api/tags", method="GET")
        try:
            with urlopen(request, timeout=5) as response:
                payload = json.loads(response.read().decode("utf-8"))
        except (HTTPError, URLError, TimeoutError, OSError) as exc:
            raise OllamaError(f"Unable to list Ollama models at {self.base_url}") from exc
        models = payload.get("models", []) if isinstance(payload, dict) else []
        return [model["name"] for model in models if isinstance(model, dict) and isinstance(model.get("name"), str)]

    def status(self) -> dict[str, Any]:
        """Report local Ollama and configured-model availability."""

        if not self.base_url or not self.model:
            return {
                "configured": False,
                "server_available": False,
                "model_available": False,
                "version": None,
                "models": [],
            }
        try:
            version_payload = self.check_connection()
            models = self.list_models()
        except OllamaError:
            return {
                "configured": True,
                "server_available": False,
                "model_available": False,
                "version": None,
                "models": [],
            }
        return {
            "configured": True,
            "server_available": True,
            "model_available": self.model in models,
            "version": version_payload.get("version"),
            "models": models,
        }

