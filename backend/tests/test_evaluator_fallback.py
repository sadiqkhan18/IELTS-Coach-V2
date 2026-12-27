"""Verify the local evaluator remains available when Ollama is unavailable."""

from app.services.evaluator_service import evaluate_response


def test_local_evaluator_fallback(monkeypatch) -> None:
    class OfflineProvider:
        model = "qwen3:4b"

        def generate_json(self, _prompt: str):
            raise RuntimeError("Ollama is offline")

    monkeypatch.setattr("app.services.evaluator_service.get_model_provider", lambda: OfflineProvider())
    result = evaluate_response("writing", "Technology can improve communication. However, people should still meet in person.")

    assert result.evaluator_source == "local-coach-evaluator"
    assert 4 <= result.overall_band <= 9
    assert result.improvements


def test_ollama_evaluation_preserves_rag_provenance(monkeypatch) -> None:
    class OnlineProvider:
        model = "qwen3:4b"

        def generate_json(self, _prompt: str):
            return {
                "overall_band": 6.5,
                "summary": "Clear response.",
                "criteria": [{"name": "Task response", "score": 6.5, "comment": "Clear."}],
                "strengths": ["Clear position."],
                "improvements": ["Add an example."],
                "grammar_notes": [],
                "vocabulary_notes": [],
            }

    class FakeRag:
        def build_context(self, _query: str, limit: int = 4):
            assert limit == 3
            return ("\nRelevant note", [{"document_id": "writing", "source": "writing.md", "chunk_index": "0", "distance": 0.1}])

    monkeypatch.setattr("app.services.evaluator_service.get_model_provider", lambda: OnlineProvider())
    monkeypatch.setattr("app.ai.rag_service.get_rag_service", lambda: FakeRag())

    result = evaluate_response("writing", "A focused response with a clear example and explanation.")

    assert result.evaluator_source == "ollama:qwen3:4b"
    assert result.rag_sources[0]["source"] == "writing.md"
