"""Unit tests for the Qwen3/Ollama client without a running model."""

import json

from app.ai.ollama_service import OllamaService


class FakeResponse:
    def __init__(self, payload: dict) -> None:
        self.payload = payload

    def __enter__(self) -> "FakeResponse":
        return self

    def __exit__(self, *_: object) -> None:
        return None

    def read(self) -> bytes:
        return json.dumps(self.payload).encode("utf-8")


def test_qwen3_model_is_configured_by_default() -> None:
    service = OllamaService(base_url="http://localhost:11434")
    assert service.model == "qwen3:4b"


def test_qwen3_thinking_block_is_removed_before_json_parsing() -> None:
    raw = '<think>internal reasoning</think>{"overall_band": 6.5}'
    parsed = OllamaService._parse_json_response(raw)

    assert parsed["overall_band"] == 6.5


def test_generate_json_uses_configured_model(monkeypatch) -> None:
    captured: dict[str, object] = {}

    def fake_urlopen(request, timeout):
        captured["url"] = request.full_url
        captured["body"] = json.loads(request.data.decode("utf-8"))
        captured["timeout"] = timeout
        return FakeResponse({"response": '{"result": "ok"}'})

    monkeypatch.setattr("app.ai.ollama_service.urlopen", fake_urlopen)
    service = OllamaService(base_url="http://localhost:11434", model="qwen3:4b")
    result = service.generate_json("Return JSON")

    assert result == {"result": "ok"}
    assert captured["url"] == "http://localhost:11434/api/generate"
    assert captured["body"]["model"] == "qwen3:4b"
    assert captured["body"]["format"] == "json"
    assert captured["body"]["think"] is False
    assert captured["body"]["options"]["num_predict"] == 512


def test_status_checks_server_and_installed_model_without_download(monkeypatch) -> None:
    responses = iter([
        FakeResponse({"version": "0.40.25"}),
        FakeResponse({"models": [{"name": "qwen3:4b"}]}),
    ])

    def fake_urlopen(_request, timeout):
        assert timeout == 5
        return next(responses)

    monkeypatch.setattr("app.ai.ollama_service.urlopen", fake_urlopen)
    result = OllamaService(base_url="http://localhost:11434", model="qwen3:4b").status()

    assert result["server_available"] is True
    assert result["model_available"] is True
    assert result["models"] == ["qwen3:4b"]
