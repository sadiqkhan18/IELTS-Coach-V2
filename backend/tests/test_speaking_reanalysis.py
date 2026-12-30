"""Persistence contracts for saved Speaking recording reanalysis."""

from datetime import datetime, timezone
from types import SimpleNamespace

from app.models.learning_activity_event import LearningActivityEvent
from app.models.practice_session import PracticeSession
from app.routers import speaking
from app.services.evaluator_service import Evaluation


class _Result:
    def __init__(self, values):
        self.values = values

    def all(self):
        return list(self.values)


class ReanalysisDB:
    def __init__(self, session_event):
        self.session_event = session_event
        self.added = []
        self.deleted = []

    def add(self, item):
        self.added.append(item)

    def scalars(self, statement):
        return _Result([])

    def scalar(self, statement):
        return self.session_event

    def delete(self, item):
        self.deleted.append(item)

    def commit(self):
        return None

    def refresh(self, item):
        return None


def test_reanalysis_updates_the_same_session_without_duplicate_completion(monkeypatch) -> None:
    session_event = LearningActivityEvent(
        id=88,
        user_id=7,
        event_type="session_completed",
        skill="speaking",
        practice_session_id=91,
        score=None,
        event_metadata={"source": "speaking_examiner"},
    )
    session = PracticeSession(
        id=91,
        user_id=7,
        skill="speaking",
        score=None,
        duration_seconds=2,
        response_text="old transcript",
        feedback={"recording_path": "7/speaking.webm"},
        completed_at=datetime.now(timezone.utc),
    )
    db = ReanalysisDB(session_event)
    monkeypatch.setattr(speaking, "evaluate_speaking_attempt", lambda *_args: Evaluation(
        overall_band=None,
        summary="Coaching estimate only.",
        criteria=[
            {"name": "Fluency and coherence", "score": 5.0, "comment": "Timing evidence."},
            {"name": "Lexical resource", "score": 5.0, "comment": "Transcript evidence."},
            {"name": "Grammatical range and accuracy", "score": 5.0, "comment": "Transcript evidence."},
            {"name": "Pronunciation", "score": None, "comment": "Not enough evidence."},
        ],
        strengths=[], improvements=[], grammar_notes=[], vocabulary_notes=[], evaluator_source="test",
    ))
    monkeypatch.setattr(speaking, "generate_sample_answer", lambda *_args: (None, "unavailable", []))
    monkeypatch.setattr(speaking, "generate_follow_up", lambda *_args: (["What else would you add?"], "catalog_fallback", []))

    response = speaking._evaluate_transcript(
        part=1,
        prompt="Talk about your daily routine",
        transcript="I has a routine and I study every day.",
        word_timings=[],
        duration_seconds=4.0,
        recording_path="7/speaking.webm",
        db=db,
        current_user=SimpleNamespace(id=7),
        transcription_provider="groq_whisper",
        existing_session=session,
    )

    assert response.session_id == 91
    assert session.id == 91
    assert session.score is None
    assert session.feedback["score_unavailable_reason"].startswith("Overall Speaking band withheld")
    assert session_event.score is None
    assert session_event.event_metadata["reanalysis"] is True
    assert not any(isinstance(item, PracticeSession) for item in db.added)
    assert sum(isinstance(item, LearningActivityEvent) and item.event_type == "session_completed" for item in db.added) == 0
