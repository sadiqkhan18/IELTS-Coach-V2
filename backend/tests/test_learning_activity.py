import pytest
from pydantic import ValidationError

from app.schemas.learning_activity import LearningActivityEventCreate


def test_learning_event_accepts_metadata_alias_and_activity_context() -> None:
    event = LearningActivityEventCreate(
        event_type="session_completed",
        skill="writing",
        activity_id="writing-task-1",
        duration_seconds=900,
        score=6.5,
        metadata={"source": "practice_session", "attempt": 1},
    )

    assert event.event_metadata == {"source": "practice_session", "attempt": 1}
    assert event.duration_seconds == 900


def test_learning_event_rejects_invalid_duration() -> None:
    with pytest.raises(ValidationError):
        LearningActivityEventCreate(event_type="session_heartbeat", duration_seconds=-1)
