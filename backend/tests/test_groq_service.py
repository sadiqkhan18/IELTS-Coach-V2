import json
from types import SimpleNamespace

import httpx
import pytest

from app.ai.groq_service import GroqError, GroqService


def test_groq_json_completion_is_structured_and_secret_is_not_in_result(monkeypatch):
    def handler(request):
        assert request.url.path.endswith("/chat/completions")
        assert request.headers["Authorization"] == "Bearer test-secret"
        return httpx.Response(200, json={"choices": [{"message": {"content": '{"feedback":"grounded"}'}}]})

    client = httpx.Client(transport=httpx.MockTransport(handler), base_url="https://groq.test/v1", headers={"Authorization": "Bearer test-secret"})
    service = GroqService(api_key="test-secret", base_url="https://groq.test/v1", model="openai/gpt-oss-20b", client=client)

    assert service.generate_json("Return JSON") == {"feedback": "grounded"}


def test_groq_invalid_json_is_rejected():
    client = httpx.Client(
        transport=httpx.MockTransport(lambda request: httpx.Response(200, json={"choices": [{"message": {"content": "not json"}}]})),
        base_url="https://groq.test/v1",
        headers={"Authorization": "Bearer test-secret"},
    )
    service = GroqService(api_key="test-secret", base_url="https://groq.test/v1", client=client)

    with pytest.raises(GroqError, match="not valid JSON"):
        service.generate_json("Return JSON")


def test_groq_transcription_maps_real_words_without_invention(monkeypatch, tmp_path):
    audio_path = tmp_path / "sample.wav"
    audio_path.write_bytes(b"audio")
    def handler(request):
        assert request.url.path.endswith("/audio/transcriptions")
        assert b"whisper-large-v3-turbo" in request.content
        return httpx.Response(200, json={
            "text": "Hello world",
            "language": "en",
            "duration": 1.5,
            "words": [{"word": " Hello", "start": 0, "end": 0.5}, {"word": " world", "start": 0.6, "end": 1.2}],
        })
    client = httpx.Client(transport=httpx.MockTransport(handler), base_url="https://groq.test/v1", headers={"Authorization": "Bearer test-secret"})
    service = GroqService(api_key="test-secret", base_url="https://groq.test/v1", client=client)

    result = service.transcribe(audio_path)

    assert result["provider"] == "groq_whisper"
    assert result["words"] == [{"word": "Hello", "start": 0.0, "end": 0.5}, {"word": "world", "start": 0.6, "end": 1.2}]


def test_groq_http_errors_rate_limits_and_timeouts_are_safe():
    rate_limited = GroqService(
        api_key="test-secret",
        base_url="https://groq.test/v1",
        client=httpx.Client(
            transport=httpx.MockTransport(lambda request: httpx.Response(429, headers={"Retry-After": "12"})),
            base_url="https://groq.test/v1",
            headers={"Authorization": "Bearer test-secret"},
        ),
    )
    with pytest.raises(GroqError, match="rate limit.*12"):
        rate_limited.list_models()

    timeout_client = httpx.Client(
        transport=httpx.MockTransport(lambda request: (_ for _ in ()).throw(httpx.ReadTimeout("timed out", request=request))),
        base_url="https://groq.test/v1",
        headers={"Authorization": "Bearer test-secret"},
    )
    with pytest.raises(GroqError, match="timed out"):
        GroqService(api_key="test-secret", base_url="https://groq.test/v1", client=timeout_client).list_models()


def test_model_router_keeps_local_provider_without_cloud_consent(monkeypatch):
    monkeypatch.setattr("app.ai.model_router.get_settings", lambda: type("Settings", (), {
        "groq_enabled": True,
        "groq_api_key": "test-secret",
        "groq_llm_model": "openai/gpt-oss-20b",
        "groq_base_url": "https://groq.test/v1",
        "groq_request_timeout_seconds": 45,
        "ai_max_response_chars": 12_000,
        "ollama_base_url": "http://localhost:11434",
        "ollama_model": "qwen3:4b",
    })())

    from app.ai.model_router import get_model_provider
    from app.ai.ollama_service import OllamaService

    assert isinstance(get_model_provider(cloud_consent=False), OllamaService)
    assert isinstance(get_model_provider(cloud_consent=True), GroqService)


def test_groq_failure_uses_one_local_fallback_without_retrying_groq(monkeypatch):
    calls = []

    class FakeGroq:
        provider_name = "groq"
        model = "openai/gpt-oss-20b"

        def generate_json(self, _prompt):
            calls.append("groq")
            raise GroqError("Groq rate limit reached; retry later")

    class FakeOllama:
        provider_name = "ollama"
        model = "qwen3:4b"

        def generate_json(self, _prompt):
            calls.append("ollama")
            return {"answer": "Local fallback response"}

    monkeypatch.setattr("app.ai.model_router.OllamaService", FakeOllama)

    from app.ai.model_router import generate_json_with_fallback

    result, provider, used_fallback = generate_json_with_fallback(FakeGroq(), "Return JSON")

    assert result == {"answer": "Local fallback response"}
    assert provider.provider_name == "ollama"
    assert provider.model == "qwen3:4b"
    assert used_fallback is True
    assert calls == ["groq", "ollama"]


def test_stt_uses_groq_before_loading_local_whisper(monkeypatch, tmp_path):
    audio_path = tmp_path / "sample.wav"
    audio_path.write_bytes(b"audio")
    settings = SimpleNamespace(
        groq_enabled=True,
        groq_api_key="test-secret",
        whisper_model_path="missing-local-model",
        whisper_device="cpu",
        whisper_compute_type="int8",
        speech_max_concurrency=1,
        speech_queue_timeout_seconds=1,
    )

    class FakeGroq:
        def transcribe(self, path, language):
            assert path == audio_path
            assert language == "en"
            return {"text": "cloud transcript", "language": "en", "duration_seconds": 1.0, "words": [], "provider": "groq_whisper"}

    monkeypatch.setattr("app.speech.stt_service.get_settings", lambda: settings)
    monkeypatch.setattr("app.speech.stt_service.GroqService", FakeGroq)
    service = __import__("app.speech.stt_service", fromlist=["WhisperSTTService"]).WhisperSTTService()
    monkeypatch.setattr(service, "_load_model", lambda: pytest.fail("local Whisper should not load after cloud success"))

    result = service.transcribe(audio_path, cloud_consent=True)

    assert result["provider"] == "groq_whisper"
    assert result["text"] == "cloud transcript"


def test_stt_consent_cleared_never_calls_groq(monkeypatch, tmp_path):
    audio_path = tmp_path / "sample.wav"
    audio_path.write_bytes(b"audio")
    settings = SimpleNamespace(
        groq_enabled=True,
        groq_api_key="test-secret",
        whisper_model_path="missing-local-model",
        whisper_device="cpu",
        whisper_compute_type="int8",
        speech_max_concurrency=1,
        speech_queue_timeout_seconds=1,
    )
    called = False

    class FakeGroq:
        def transcribe(self, *_args):
            nonlocal called
            called = True
            return {"text": "must not be used"}

    monkeypatch.setattr("app.speech.stt_service.get_settings", lambda: settings)
    monkeypatch.setattr("app.speech.stt_service.GroqService", FakeGroq)
    from app.speech.stt_service import SpeechServiceError, WhisperSTTService

    service = WhisperSTTService()
    with pytest.raises(SpeechServiceError, match="does not exist"):
        service.transcribe(audio_path, cloud_consent=False)

    assert called is False


def test_writing_evaluator_passes_explicit_consent_to_provider(monkeypatch):
    calls = []

    class FakeProvider:
        provider_name = "groq"
        model = "openai/gpt-oss-20b"

        def generate_json(self, _prompt):
            return {
                "overall_band": 6.0,
                "summary": "A clear coaching estimate.",
                "criteria": [{"name": f"Criterion {index}", "score": 6.0, "comment": "Good."} for index in range(4)],
                "strengths": ["Clear position."],
                "improvements": ["Add a specific example."],
                "grammar_notes": [],
                "vocabulary_notes": [],
            }

    def select_provider(*, cloud_consent=False):
        calls.append(cloud_consent)
        return FakeProvider()

    monkeypatch.setattr("app.services.writing_examiner_service.get_model_provider", select_provider)
    monkeypatch.setattr("app.services.writing_examiner_service.get_rag_service", lambda: type("Rag", (), {"build_context": lambda *_args, **_kwargs: ("", [])})())

    from app.services.writing_examiner_service import evaluate_writing_response

    _, result = evaluate_writing_response(
        "task2",
        "Discuss both views and give your opinion.",
        "A response with a clear position and supporting explanation. " * 80,
        cloud_consent=True,
    )

    assert calls == [True]
    assert result.evaluator_source == "groq:openai/gpt-oss-20b"
