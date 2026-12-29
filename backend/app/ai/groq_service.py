"""Small, secret-safe Groq client using the OpenAI-compatible HTTP API."""

from __future__ import annotations

import json
import mimetypes
from pathlib import Path
from threading import Lock
from typing import Any

import httpx

from app.config import get_settings


class GroqError(RuntimeError):
    """Raised when Groq cannot provide a valid response."""


_sync_clients: dict[str, httpx.Client] = {}
_async_clients: dict[str, httpx.AsyncClient] = {}
_client_lock = Lock()


def _client_key(base_url: str, api_key: str) -> str:
    # The key itself is never retained in a client-pool key or returned.
    import hashlib

    return f"{base_url}|{hashlib.sha256(api_key.encode('utf-8')).hexdigest()[:16]}"


def close_groq_clients() -> None:
    with _client_lock:
        clients = list(_sync_clients.values())
        _sync_clients.clear()
    for client in clients:
        client.close()


async def close_groq_async_clients() -> None:
    with _client_lock:
        clients = list(_async_clients.values())
        _async_clients.clear()
    for client in clients:
        await client.aclose()


class GroqService:
    """Call Groq only when explicitly configured by the application."""

    provider_name = "groq"

    def __init__(
        self,
        base_url: str | None = None,
        api_key: str | None = None,
        model: str | None = None,
        client: httpx.Client | None = None,
        async_client: httpx.AsyncClient | None = None,
    ) -> None:
        settings = get_settings()
        self.base_url = (base_url or settings.groq_base_url).rstrip("/")
        self.api_key = api_key if api_key is not None else settings.groq_api_key
        self.model = model or settings.groq_llm_model
        self.whisper_model = settings.groq_whisper_model
        self.timeout_seconds = settings.groq_request_timeout_seconds
        self.max_response_chars = settings.ai_max_response_chars
        self._client = client
        self._async_client = async_client
        self._client_key = _client_key(self.base_url, self.api_key) if self.api_key else ""

    @property
    def configured(self) -> bool:
        return bool(self.api_key and self.model and self.base_url)

    def _get_client(self) -> httpx.Client:
        if self._client is not None:
            return self._client
        with _client_lock:
            client = _sync_clients.get(self._client_key)
            if client is None:
                client = httpx.Client(
                    base_url=self.base_url,
                    headers={"Authorization": f"Bearer {self.api_key}"},
                    timeout=httpx.Timeout(self.timeout_seconds),
                    verify=True,
                )
                _sync_clients[self._client_key] = client
        return client

    def _get_async_client(self) -> httpx.AsyncClient:
        if self._async_client is not None:
            return self._async_client
        with _client_lock:
            client = _async_clients.get(self._client_key)
            if client is None:
                client = httpx.AsyncClient(
                    base_url=self.base_url,
                    headers={"Authorization": f"Bearer {self.api_key}"},
                    timeout=httpx.Timeout(self.timeout_seconds),
                    verify=True,
                )
                _async_clients[self._client_key] = client
        return client

    @staticmethod
    def _error_from_response(response: httpx.Response, operation: str) -> GroqError:
        if response.status_code == 429:
            retry_after = response.headers.get("retry-after")
            suffix = f" Retry after {retry_after} seconds." if retry_after and retry_after.isdigit() else ""
            return GroqError(f"Groq rate limit reached; retry later.{suffix}")
        if response.status_code in {401, 403}:
            return GroqError("Groq authentication was rejected")
        return GroqError(f"Groq {operation} failed with HTTP {response.status_code}")

    def _decode_response(self, response: httpx.Response, operation: str) -> dict[str, Any]:
        if response.status_code >= 400:
            raise self._error_from_response(response, operation)
        if len(response.content) > self.max_response_chars * 2:
            raise GroqError("Groq response exceeded the configured size limit")
        try:
            parsed = response.json()
        except (ValueError, json.JSONDecodeError) as exc:
            raise GroqError("Groq returned malformed JSON") from exc
        if not isinstance(parsed, dict):
            raise GroqError("Groq response must be a JSON object")
        return parsed

    def _request(self, path: str, payload: dict[str, Any] | None = None) -> dict[str, Any]:
        if not self.configured:
            raise GroqError("Groq is not configured")
        try:
            response = self._get_client().request(
                "POST" if payload is not None else "GET",
                f"/{path.lstrip('/')}",
                json=payload if payload is not None else None,
            )
        except httpx.TimeoutException as exc:
            raise GroqError("Groq request timed out") from exc
        except httpx.RequestError as exc:
            raise GroqError("Unable to reach Groq") from exc
        return self._decode_response(response, path)

    async def _async_request(self, path: str, payload: dict[str, Any] | None = None) -> dict[str, Any]:
        if not self.configured:
            raise GroqError("Groq is not configured")
        try:
            response = await self._get_async_client().request(
                "POST" if payload is not None else "GET",
                f"/{path.lstrip('/')}",
                json=payload if payload is not None else None,
            )
        except httpx.TimeoutException as exc:
            raise GroqError("Groq request timed out") from exc
        except httpx.RequestError as exc:
            raise GroqError("Unable to reach Groq") from exc
        return self._decode_response(response, path)

    @staticmethod
    def _parse_completion(payload: dict[str, Any], max_response_chars: int) -> dict[str, Any]:
        choices = payload.get("choices")
        if not isinstance(choices, list) or not choices or not isinstance(choices[0], dict):
            raise GroqError("Groq returned no completion choices")
        message = choices[0].get("message")
        content = message.get("content") if isinstance(message, dict) else None
        if not isinstance(content, str) or not content.strip():
            raise GroqError("Groq returned no completion text")
        if len(content) > max_response_chars:
            raise GroqError("Groq completion exceeded the configured size limit")
        try:
            parsed = json.loads(content)
        except json.JSONDecodeError as exc:
            raise GroqError("Groq completion was not valid JSON") from exc
        if not isinstance(parsed, dict):
            raise GroqError("Groq completion JSON must be an object")
        return parsed

    def _chat_payload(self, prompt: str, system_prompt: str | None, max_completion_tokens: int | None = None) -> dict[str, Any]:
        messages: list[dict[str, str]] = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        messages.append({"role": "user", "content": prompt})
        return {
            "model": self.model,
            "messages": messages,
            "temperature": 0.2,
            "max_completion_tokens": min(max_completion_tokens or self.max_response_chars, 8_000),
            "response_format": {"type": "json_object"},
        }

    def generate_json(self, prompt: str, system_prompt: str | None = None, max_completion_tokens: int | None = None) -> dict[str, Any]:
        payload = self._request("chat/completions", self._chat_payload(prompt, system_prompt, max_completion_tokens))
        return self._parse_completion(payload, self.max_response_chars)

    async def generate_json_async(self, prompt: str, system_prompt: str | None = None, max_completion_tokens: int | None = None) -> dict[str, Any]:
        payload = await self._async_request("chat/completions", self._chat_payload(prompt, system_prompt, max_completion_tokens))
        return self._parse_completion(payload, self.max_response_chars)

    def list_models(self) -> list[str]:
        payload = self._request("models")
        data = payload.get("data", [])
        return [item["id"] for item in data if isinstance(item, dict) and isinstance(item.get("id"), str)]

    async def list_models_async(self) -> list[str]:
        payload = await self._async_request("models")
        data = payload.get("data", [])
        return [item["id"] for item in data if isinstance(item, dict) and isinstance(item.get("id"), str)]

    @staticmethod
    def _transcription_result(payload: dict[str, Any], language: str) -> dict[str, Any]:
        text = payload.get("text")
        if not isinstance(text, str) or not text.strip():
            raise GroqError("Groq transcription returned no speech")
        raw_words = payload.get("words", [])
        if not isinstance(raw_words, list):
            raw_words = []
        words = [
            {"word": word["word"].strip(), "start": float(word["start"]), "end": float(word["end"])}
            for word in raw_words
            if isinstance(word, dict)
            and isinstance(word.get("word"), str)
            and isinstance(word.get("start"), (int, float))
            and isinstance(word.get("end"), (int, float))
            and word["word"].strip()
        ]
        return {
            "text": text.strip(),
            "language": payload.get("language") if isinstance(payload.get("language"), str) else language,
            "duration_seconds": payload.get("duration") if isinstance(payload.get("duration"), (int, float)) else None,
            "words": words,
            "provider": "groq_whisper",
        }

    def _transcription_request_data(self, audio_path: Path, language: str) -> dict[str, Any]:
        content_type = mimetypes.guess_type(audio_path.name)[0] or "application/octet-stream"
        return {
            "form": {
                "model": self.whisper_model,
                "language": language,
                "response_format": "verbose_json",
                "timestamp_granularities[]": "word",
            },
            "content_type": content_type,
        }

    def transcribe(self, audio_path: Path, language: str = "en") -> dict[str, Any]:
        if not self.configured:
            raise GroqError("Groq is not configured")
        if not audio_path.exists() or audio_path.stat().st_size == 0:
            raise GroqError("The audio file is empty or unavailable")
        try:
            request_data = self._transcription_request_data(audio_path, language)
            with audio_path.open("rb") as audio_file:
                response = self._get_client().post(
                    "/audio/transcriptions",
                    data=request_data["form"],
                    files={"file": (audio_path.name, audio_file, request_data["content_type"])},
                )
        except httpx.TimeoutException as exc:
            raise GroqError("Groq transcription timed out") from exc
        except httpx.RequestError as exc:
            raise GroqError("Unable to reach Groq transcription") from exc
        return self._transcription_result(self._decode_response(response, "transcription"), language)

    async def transcribe_async(self, audio_path: Path, language: str = "en") -> dict[str, Any]:
        if not self.configured:
            raise GroqError("Groq is not configured")
        if not audio_path.exists() or audio_path.stat().st_size == 0:
            raise GroqError("The audio file is empty or unavailable")
        try:
            request_data = self._transcription_request_data(audio_path, language)
            with audio_path.open("rb") as audio_file:
                response = await self._get_async_client().post(
                    "/audio/transcriptions",
                    data=request_data["form"],
                    files={"file": (audio_path.name, audio_file, request_data["content_type"])},
                )
        except httpx.TimeoutException as exc:
            raise GroqError("Groq transcription timed out") from exc
        except httpx.RequestError as exc:
            raise GroqError("Unable to reach Groq transcription") from exc
        return self._transcription_result(self._decode_response(response, "transcription"), language)

    def status(self) -> dict[str, Any]:
        if not self.configured:
            return {"configured": False, "api_available": False, "model_available": False, "models": []}
        try:
            models = self.list_models()
        except GroqError:
            return {"configured": True, "api_available": False, "model_available": False, "models": []}
        return {
            "configured": True,
            "api_available": True,
            "model_available": self.model in models,
            "models": models,
        }
