from datetime import datetime, timezone
from types import SimpleNamespace

from app.routers.reading import _persist_alignment_mistakes, grade_academic_reading_test, grade_general_training_reading_test, grade_reading_passage, list_reading_passages, read_academic_reading_test, read_general_training_reading_test
from app.schemas.reading import ReadingAnswerSubmission
from app.services.reading_catalog import get_reading_passage
from app.services.reading_service import grade_reading


def test_reading_catalog_hides_answer_keys() -> None:
    passages = list_reading_passages(None, None, SimpleNamespace(id=7))

    assert passages
    assert {question.question_type for question in passages[0].questions} == {
        "multiple_choice", "true_false_not_given", "matching_headings", "sentence_completion", "short_answer",
        "yes_no_not_given", "matching_information", "summary_completion",
    }
    assert "answer" not in passages[0].questions[0].model_dump()
    assert passages[0].content_version.startswith("sha256:")
    assert len(passages) == 16
    assert sum(len(passage.questions) for passage in passages) == 128
    assert {passage.track for passage in passages} == {"academic", "general_training"}
    assert all(passage.source and passage.license for passage in passages)


def test_reading_catalog_supports_topic_and_difficulty_filters() -> None:
    filtered = list_reading_passages("Health and learning", "advanced", SimpleNamespace(id=7))

    assert [passage.id for passage in filtered] == ["sleep-and-memory"]


def test_academic_test_exposes_40_questions_and_hides_mock_hints() -> None:
    mock_test = read_academic_reading_test("mock", SimpleNamespace(id=7))

    assert mock_test.total_questions == 40
    assert len(mock_test.passages) == 5
    assert mock_test.hints_available is False


def test_general_training_mock_is_a_separate_complete_40_question_contract() -> None:
    mock_test = read_general_training_reading_test("mock", SimpleNamespace(id=7))

    assert mock_test.track == "general_training"
    assert mock_test.total_questions == 40
    assert len(mock_test.passages) == 5
    assert mock_test.hints_available is False


def test_reading_grading_returns_evidence_and_normalises_short_answers() -> None:
    passage = get_reading_passage("urban-tree-canopy")
    assert passage is not None

    results, correct, percentage = grade_reading(
        passage,
        {"utc-mcq": "To explain benefits and limits of urban tree planting", "utc-tfng": "true", "utc-heading": "i", "utc-completion": "Flood", "utc-short": "local residents", "utc-ynng": "no", "utc-info": "1", "utc-summary": "vapor"},
    )

    assert correct == 8
    assert percentage == 100.0
    assert all(result.evidence for result in results)


def test_reading_grading_rejects_answers_over_the_question_word_limit() -> None:
    passage = get_reading_passage("urban-tree-canopy")
    assert passage is not None

    results, correct, _ = grade_reading(passage, {"utc-completion": "Flood water quickly"})

    completion = next(result for result in results if result.question_id == "utc-completion")
    assert completion.correct is False
    assert correct == 0


def test_reading_grading_returns_stable_evidence_offsets() -> None:
    passage = get_reading_passage("urban-tree-canopy")
    assert passage is not None

    results, _, _ = grade_reading(passage, {})
    result = next(item for item in results if item.question_id == "utc-tfng")
    assert result.evidence_start is not None
    assert result.evidence_end is not None
    assert passage["passage"][result.evidence_start:result.evidence_end].startswith("Trees provide shade")


def test_reading_grade_endpoint_persists_estimated_attempt() -> None:
    class FakeDB:
        def __init__(self):
            self.added = []

        def add(self, item):
            self.added.append(item)

        def flush(self):
            self.added[0].id = 52

        def commit(self):
            pass

        def refresh(self, item):
            item.completed_at = datetime.now(timezone.utc)

    db = FakeDB()
    result = grade_reading_passage(
        "urban-tree-canopy",
        ReadingAnswerSubmission(answers={"utc-mcq": "wrong"}, duration_seconds=90),
        db,
        SimpleNamespace(id=7),
    )

    assert result.session_id == 52
    assert result.correct_answers == 0
    assert db.added[1].event_metadata["source"] == "reading_answer_key"


def test_full_mock_grade_persists_40_question_result() -> None:
    class FakeDB:
        def __init__(self):
            self.added = []

        def add(self, item):
            self.added.append(item)

        def flush(self):
            self.added[0].id = 53

        def commit(self):
            pass

        def refresh(self, item):
            item.completed_at = datetime.now(timezone.utc)

    db = FakeDB()
    result = grade_academic_reading_test(
        ReadingAnswerSubmission(mode="mock", duration_seconds=3_500),
        db,
        SimpleNamespace(id=7),
    )

    assert result.session_id == 53
    assert result.total_questions == 40
    assert result.mode == "mock"


def test_general_training_grade_uses_its_own_answer_key() -> None:
    class FakeDB:
        def __init__(self):
            self.added = []

        def add(self, item):
            self.added.append(item)

        def flush(self):
            self.added[0].id = 54

        def commit(self):
            pass

        def refresh(self, item):
            item.completed_at = datetime.now(timezone.utc)

    result = grade_general_training_reading_test(
        ReadingAnswerSubmission(mode="practice", duration_seconds=120),
        FakeDB(),
        SimpleNamespace(id=7),
    )

    assert result.track == "general_training"
    assert result.total_questions == 40


def test_reading_alignment_mistakes_are_persisted_as_user_scoped_events() -> None:
    class FakeDB:
        def __init__(self):
            self.added = []

        def add(self, item):
            self.added.append(item)

    db = FakeDB()
    _persist_alignment_mistakes(db, 7, "urban-tree-canopy", 55, [{"reference": "trees", "actual": "tree", "classification": "substituted", "reference_index": 1, "actual_index": 1, "timestamp_available": True, "actual_start": 0.2, "actual_end": 0.4, "uncertainty": "Transcript comparison only."}])

    assert len(db.added) == 1
    assert db.added[0].user_id == 7
    assert db.added[0].event_type == "reading_mistake"
    assert db.added[0].event_metadata["recording_reference"] == 55
