from app.main import app
from app.services.grammar_bank import DIFFICULTIES, GRAMMAR_QUESTIONS, QUESTION_BY_ID, TOPICS, grade_question


def test_grammar_bank_has_180_validated_questions_across_topics_levels_and_types() -> None:
    assert len(GRAMMAR_QUESTIONS) == 180
    assert {item["topic"] for item in GRAMMAR_QUESTIONS} == set(TOPICS)
    assert {item["difficulty"] for item in GRAMMAR_QUESTIONS} == set(DIFFICULTIES)
    assert {item["question_type"] for item in GRAMMAR_QUESTIONS} == {"multiple_choice", "fill_blank", "correction", "selection", "transformation"}
    assert all(item["id"] in QUESTION_BY_ID and item["answer"] for item in GRAMMAR_QUESTIONS)
    assert all(len([item for item in GRAMMAR_QUESTIONS if item["topic"] == topic and item["difficulty"] == difficulty]) == 5 for topic in TOPICS for difficulty in DIFFICULTIES)


def test_grammar_grading_is_deterministic_and_accepts_declared_alternatives() -> None:
    question = next(item for item in GRAMMAR_QUESTIONS if item["id"].endswith("english-tenses-basic-02"))
    assert grade_question(question, "have read")
    assert grade_question(question, "  HAVE   READ ")
    assert not grade_question(question, "read")


def test_grammar_routes_are_authenticated_and_registered() -> None:
    paths = app.openapi()["paths"]
    for path in ("/grammar/topics", "/grammar/sessions", "/grammar/sessions/{session_id}", "/grammar/sessions/{session_id}/submit", "/grammar/sessions/{session_id}/retry"):
        assert path in paths
    for operation in (paths["/grammar/sessions"]["post"], paths["/grammar/sessions/{session_id}/submit"]["post"], paths["/grammar/sessions/{session_id}/retry"]["post"]):
        assert any("bearer" in str(security).lower() for security in operation.get("security", []))
