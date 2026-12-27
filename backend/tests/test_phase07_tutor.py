from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.routers import tutor as tutor_router
from app.schemas.ai import TutorMessageCreate
from app.services import tutor_service as tutor_module


def test_tutor_router_rejects_whitespace_only_messages(monkeypatch) -> None:
    monkeypatch.setattr(tutor_router, "_owned_conversation", lambda *_args: SimpleNamespace(id=7, personalization_enabled=True))

    with pytest.raises(HTTPException, match="cannot be blank") as raised:
        tutor_router.send_message(
            7,
            TutorMessageCreate(content="   "),
            SimpleNamespace(),
            SimpleNamespace(id=11),
        )

    assert raised.value.status_code == 422


def test_tutor_does_not_present_rule_based_text_as_ai_when_provider_times_out(monkeypatch) -> None:
    monkeypatch.setattr(tutor_module, "_knowledge", lambda _query: {"context": "", "sources": []})

    class UnavailableProvider:
        provider_name = "ollama"
        model = "qwen3:4b"

        def generate_json(self, _prompt: str):
            raise TimeoutError("provider timeout")

    monkeypatch.setattr(tutor_module, "get_model_provider", lambda **_kwargs: UnavailableProvider())
    result = tutor_module.tutor_service.reply(
        None,
        SimpleNamespace(full_name="Phase Seven Learner"),
        "Explain one IELTS writing strategy.",
        personalization_enabled=False,
        cloud_consent=False,
        history=[],
    )

    assert result["source"] == "provider_unavailable"
    assert "No AI-generated answer was produced" in result["content"]
