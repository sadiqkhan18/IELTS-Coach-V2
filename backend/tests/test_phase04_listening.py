from datetime import datetime, timezone
from types import SimpleNamespace

from app.routers.modules import _grade_advanced_question, grade_advanced_listening, listening_test_catalog, read_listening_test
from app.schemas.modules import ListeningAdvancedAnswerSubmission
from app.services.listening_catalog import LISTENING_TESTS, SUPPORTED_LISTENING_TYPES, validate_listening_catalog


def _all_answers(test_id: str) -> dict[str, str | list[str]]:
    test = next(item for item in LISTENING_TESTS if item["id"] == test_id)
    return {question["id"]: question["answer"] for section in test["sections"] for question in section["questions"]}


def test_phase04_catalog_has_three_complete_reviewed_tests() -> None:
    validate_listening_catalog()
    assert len(LISTENING_TESTS) == 3
    assert all(len(test["sections"]) == 4 for test in LISTENING_TESTS)
    assert all(sum(len(section["questions"]) for section in test["sections"]) == 40 for test in LISTENING_TESTS)
    assert {question["question_type"] for test in LISTENING_TESTS for section in test["sections"] for question in section["questions"]} == set(SUPPORTED_LISTENING_TYPES)


def test_phase04_read_contract_hides_scripts_and_answer_keys() -> None:
    result = read_listening_test("listening-complete-01", SimpleNamespace(id=7))
    dumped = result.model_dump()
    assert len(result.sections) == 4
    assert sum(section.question_count for section in result.sections) == 40
    assert "script" not in dumped["sections"][0]
    assert "answer" not in dumped["sections"][0]["questions"][0]


def test_phase04_normalization_supports_case_whitespace_numbers_and_word_limits() -> None:
    question = {"answer": "12,000", "accepted_answers": ["12000"], "word_limit": 1}
    assert _grade_advanced_question(question, " 12,000 ")
    assert _grade_advanced_question({"answer": ["Tuesday", "the projector"]}, [" the projector ", "TUESDAY"])
    assert not _grade_advanced_question({"answer": "Friday", "accepted_answers": [], "word_limit": 1}, "Friday afternoon")


def test_phase04_grade_persists_a_full_mock_and_section_type_metrics() -> None:
    class FakeDB:
        def __init__(self):
            self.added = []

        def add(self, item):
            self.added.append(item)

        def flush(self):
            if self.added and getattr(self.added[0], "id", None) is None:
                self.added[0].id = 410

        def commit(self):
            pass

        def refresh(self, item):
            item.completed_at = datetime.now(timezone.utc)

    db = FakeDB()
    test_id = "listening-complete-01"
    result = grade_advanced_listening(
        test_id,
        ListeningAdvancedAnswerSubmission(test_id=test_id, answers=_all_answers(test_id), duration_seconds=1, attempt_id="attempt-123456"),
        db,
        SimpleNamespace(id=7),
    )
    assert result.correct_answers == 40
    assert result.incorrect_answers == 0
    assert result.unanswered_questions == 0
    assert len(result.section_performance) == 4
    assert {item.question_type for item in result.question_type_performance} == set(SUPPORTED_LISTENING_TYPES)
    assert result.audio_evidence_available is False
    assert any(getattr(item, "event_type", None) == "session_completed" for item in db.added)


def test_phase04_incomplete_submission_marks_unanswered_without_llm() -> None:
    class FakeDB:
        def __init__(self):
            self.added = []

        def add(self, item):
            self.added.append(item)

        def flush(self):
            self.added[0].id = 411

        def commit(self):
            pass

        def refresh(self, item):
            item.completed_at = datetime.now(timezone.utc)

    result = grade_advanced_listening(
        "listening-complete-02",
        ListeningAdvancedAnswerSubmission(test_id="listening-complete-02", answers={}, duration_seconds=0),
        FakeDB(),
        SimpleNamespace(id=7),
    )
    assert result.unanswered_questions == 40
    assert result.correct_answers == 0


def test_phase04_catalog_endpoint_reports_actual_progression_records() -> None:
    class FakeDB:
        def scalars(self, _statement):
            class Result:
                def all(self):
                    return []
            return Result()

    summaries = listening_test_catalog(FakeDB(), SimpleNamespace(id=7))
    assert [summary.total_questions for summary in summaries] == [40, 40, 40]
    assert all(summary.completed_attempts == 0 for summary in summaries)
