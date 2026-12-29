from datetime import datetime, timezone
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.routers.modules import grade_listening, grade_listening_mock_route, listening_mock
from app.schemas.modules import ListeningAnswerSubmission
from app.services.module_catalog import LISTENING_MOCK_ID, SPEAKING_PARTS, estimated_listening_band, listening_band_from_raw


def test_speaking_catalog_contains_all_three_ielts_parts() -> None:
    assert [part["part"] for part in SPEAKING_PARTS] == [1, 2, 3]
    assert SPEAKING_PARTS[1]["cue_card"]
    assert len(SPEAKING_PARTS[2]["questions"]) == 3


def test_listening_grading_returns_explanations_and_estimated_band() -> None:
    result = grade_listening(
        "library-membership",
        ListeningAnswerSubmission(answers={"opening": "8:30", "cost": "£12", "books": "4"}),
        None,
    )

    assert result.correct_answers == 2
    assert result.total_questions == 4
    assert result.percentage == 50.0
    assert result.estimated_band == estimated_listening_band(50.0)
    assert all(item.explanation for item in result.results)


def test_listening_mock_exposes_two_sections_and_eight_questions() -> None:
    result = listening_mock(SimpleNamespace(id=7))

    assert result.id == LISTENING_MOCK_ID
    assert len(result.sections) == 2
    assert result.total_questions == 8


def test_complete_listening_raw_score_conversion_uses_average_guidance() -> None:
    assert listening_band_from_raw(40) == 9.0
    assert listening_band_from_raw(30) == 7.0


def test_listening_mock_grading_persists_timed_result() -> None:
    class FakeDB:
        def __init__(self):
            self.added = []

        def add(self, item):
            self.added.append(item)

        def flush(self):
            self.added[0].id = 71

        def commit(self):
            pass

        def refresh(self, item):
            item.completed_at = datetime.now(timezone.utc)

    db = FakeDB()
    result = grade_listening_mock_route(
        ListeningAnswerSubmission(mode="mock", duration_seconds=600),
        db,
        SimpleNamespace(id=7),
    )

    assert result.session_id == 71
    assert result.total_questions == 8
    assert result.incorrect_answers == 0
    assert result.unanswered_questions == 8
    assert result.transcript_by_section
    assert db.added[1].event_metadata["mock_id"] == LISTENING_MOCK_ID


def test_listening_mock_rejects_attempts_over_the_time_limit() -> None:
    with pytest.raises(HTTPException, match="time limit exceeded"):
        grade_listening_mock_route(
            ListeningAnswerSubmission(mode="mock", duration_seconds=1_201),
            None,
            SimpleNamespace(id=7),
        )
