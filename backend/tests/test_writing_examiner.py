from datetime import datetime, timezone
from types import SimpleNamespace

import pytest

from fastapi import HTTPException

from app.routers.writing import analyze_draft, evaluate_writing, evaluate_writing_mock
from app.schemas.writing import WritingAnalysisRequest, WritingExaminerRequest, WritingMockRequest, WritingMockTaskRequest
from app.services.evaluator_service import Evaluation
from app.services.writing_examiner_service import analyze_writing_draft, evaluate_writing_response


def test_draft_analysis_returns_unicode_safe_revisioned_correction_cards() -> None:
    response = "I has a good good idea. People is happy."
    result = analyze_writing_draft("task2", "academic", "Discuss the issue clearly.", response, revision=7)

    assert result["revision"] == 7
    assert result["offset_encoding"] == "unicode_code_points"
    assert result["minimum_reached"] is False
    assert result["feedback"] is None
    assert result["annotations"]
    for annotation in result["annotations"]:
        assert response[annotation["start"]:annotation["end"]] == annotation["original"]
        assert annotation["revision"] == 7


def test_draft_analysis_only_calls_examiner_when_explicit_and_long_enough(monkeypatch) -> None:
    called = []

    def fake_evaluate(task_type: str, prompt: str, response: str):
        called.append((task_type, prompt, response))
        return 250, Evaluation(
            overall_band=6.0,
            summary="Coaching estimate.",
            criteria=[{"name": name, "score": 6.0, "comment": "Good."} for name in ["Task response", "Coherence and cohesion", "Lexical resource", "Grammatical range and accuracy"]],
            strengths=["Clear."], improvements=["Develop more."], grammar_notes=[], vocabulary_notes=[], evaluator_source="test",
        )

    monkeypatch.setattr("app.services.writing_examiner_service.evaluate_writing_response", fake_evaluate)
    short = analyze_writing_draft("task2", "academic", "Discuss this topic clearly.", "A short response.", 1, include_estimate=True)
    assert short["feedback"] is None
    assert called == []

    long = analyze_writing_draft("task2", "academic", "Discuss this topic clearly.", "This is a complete response. " * 80, 2, include_estimate=True)
    assert long["feedback"]["overall_band"] == 6.0
    assert len(called) == 1


def test_individual_writing_endpoint_rejects_incomplete_response(monkeypatch) -> None:
    monkeypatch.setattr("app.routers.writing.evaluate_writing_response", lambda *_args: (12, Evaluation(
        overall_band=4.0, summary="Estimate.", criteria=[], strengths=[], improvements=[], grammar_notes=[], vocabulary_notes=[], evaluator_source="test",
    )))

    with pytest.raises(HTTPException, match="Task 2 requires at least 250 words"):
        evaluate_writing(
            WritingExaminerRequest(task_type="task2", prompt="Discuss both views and give your opinion.", response_text="This response is deliberately short."),
            None,
            SimpleNamespace(id=7),
        )


def test_draft_endpoint_returns_revision_contract(monkeypatch) -> None:
    monkeypatch.setattr("app.routers.writing.analyze_writing_draft", lambda *_args: {
        "task_type": "task1", "writing_type": "academic", "analysis_id": "abc", "revision": 4,
        "offset_encoding": "unicode_code_points", "word_count": 2, "minimum_words": 150,
        "minimum_reached": False, "ready_for_submission": True, "annotations": [],
        "suggestions": ["Continue drafting."], "feedback": None,
    })
    result = analyze_draft(WritingAnalysisRequest(task_type="task1", prompt="Describe the chart.", response_text="A chart.", revision=4), SimpleNamespace(id=7))
    assert result.revision == 4
    assert result.offset_encoding == "unicode_code_points"


def test_writing_local_examiner_reports_task_minimum_and_rubric(monkeypatch) -> None:
    class OfflineProvider:
        model = "qwen3:4b"

        def generate_json(self, _prompt: str):
            raise RuntimeError("Ollama is offline")

    monkeypatch.setattr("app.services.writing_examiner_service.get_model_provider", lambda: OfflineProvider())
    monkeypatch.setattr(
        "app.services.writing_examiner_service.get_rag_service",
        lambda: (_ for _ in ()).throw(RuntimeError("RAG unavailable")),
    )

    count, result = evaluate_writing_response(
        "task2",
        "Some people believe technology has improved communication. Discuss both views and give your opinion.",
        "Technology has changed communication in many ways. However, people still need meaningful relationships. "
        * 20,
    )

    assert count >= 250
    assert result.evaluator_source == "local-writing-examiner"
    assert [criterion["name"] for criterion in result.criteria] == [
        "Task response",
        "Coherence and cohesion",
        "Lexical resource",
        "Grammatical range and accuracy",
    ]


def test_writing_ollama_examiner_keeps_rag_sources(monkeypatch) -> None:
    class OnlineProvider:
        model = "qwen3:4b"

        def generate_json(self, prompt: str):
            assert "IELTS Writing Task 1" in prompt
            return {
                "overall_band": 6.0,
                "summary": "A clear coaching estimate.",
                "criteria": [{"name": f"Criterion {index}", "score": 6.0, "comment": "Good."} for index in range(4)],
                "strengths": ["Clear overview."],
                "improvements": ["Add more detail."],
                "grammar_notes": [],
                "vocabulary_notes": [],
            }

    class FakeRag:
        def build_context(self, _query: str, limit: int = 4):
            assert limit == 3
            return "\nSource note", [{"document_id": "task1", "source": "writing-task1.md", "chunk_index": "0", "distance": 0.2}]

    monkeypatch.setattr("app.services.writing_examiner_service.get_model_provider", lambda: OnlineProvider())
    monkeypatch.setattr("app.services.writing_examiner_service.get_rag_service", lambda: FakeRag())

    _, result = evaluate_writing_response("task1", "The chart shows changes over time.", "The chart illustrates a change over time. " * 40)

    assert result.evaluator_source == "ollama:qwen3:4b"
    assert result.rag_sources[0]["source"] == "writing-task1.md"


def test_invalid_ollama_rubric_uses_safe_local_fallback(monkeypatch) -> None:
    class InvalidProvider:
        model = "qwen3:4b"

        def generate_json(self, _prompt: str):
            return {"overall_band": 7, "summary": "Looks good", "criteria": [{"score": 7, "comment": "Only one."}]}

    monkeypatch.setattr("app.services.writing_examiner_service.get_model_provider", lambda: InvalidProvider())
    monkeypatch.setattr("app.services.writing_examiner_service.get_rag_service", lambda: (_ for _ in ()).throw(RuntimeError()))

    _, result = evaluate_writing_response("task2", "Discuss both views and give your opinion.", "A response. " * 80)

    assert result.evaluator_source == "local-writing-examiner"
    assert len(result.criteria) == 4


def test_writing_endpoint_persists_session_and_activity_event(monkeypatch) -> None:
    class FakeDB:
        def __init__(self):
            self.added = []

        def add(self, item):
            self.added.append(item)

        def flush(self):
            self.added[0].id = 41

        def commit(self):
            pass

        def refresh(self, _item):
            _item.completed_at = datetime.now(timezone.utc)

    evaluation = Evaluation(
        overall_band=6.0,
        summary="Coaching estimate: clear response.",
        criteria=[{"name": name, "score": 6.0, "comment": "Good."} for name in [
            "Task response", "Coherence and cohesion", "Lexical resource", "Grammatical range and accuracy"
        ]],
        strengths=["Clear position."],
        improvements=["Add a specific example."],
        grammar_notes=[],
        vocabulary_notes=[],
        evaluator_source="local-writing-examiner",
    )
    monkeypatch.setattr("app.routers.writing.evaluate_writing_response", lambda *_args: (260, evaluation))

    db = FakeDB()
    result = evaluate_writing(
        WritingExaminerRequest(task_type="task2", prompt="Discuss both views and give your opinion.", response_text="A complete response. " * 90),
        db,
        SimpleNamespace(id=7),
    )

    assert result.session.id == 41
    assert result.feedback.criteria[0].name == "Task response"
    assert db.added[1].event_metadata["source"] == "writing_examiner"


def test_writing_mock_returns_feedback_only_when_task_minimums_are_not_reached(monkeypatch) -> None:
    payload = WritingMockRequest(
        task1=WritingMockTaskRequest(prompt="Describe this chart clearly.", response_text="This response is deliberately too short."),
        task2=WritingMockTaskRequest(prompt="Discuss both views and give your opinion.", response_text="This response is deliberately too short."),
    )
    class FakeDB:
        def __init__(self):
            self.added = []

        def add(self, item):
            self.added.append(item)

        def flush(self):
            self.added[0].id = 42

        def commit(self):
            pass

        def refresh(self, item):
            item.completed_at = datetime.now(timezone.utc)

    result = evaluate_writing_mock(payload, FakeDB(), SimpleNamespace(id=7))
    assert result.combined_band is None
    assert result.combined_feedback.assessment_status == "feedback_only"
