from datetime import datetime, timezone

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database.base import Base
from app.models import LearningActivityEvent, PracticeSession, StudentPreferences, User
from app.services.dashboard_intelligence import build_dashboard_overview


def _db() -> Session:
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    return Session(engine)


def test_empty_dashboard_has_four_honest_skill_cards() -> None:
    with _db() as db:
        user = User(email="empty@example.com", full_name="Empty Student", password_hash="not-a-secret", target_band=6.5)
        db.add(user)
        db.flush()
        db.add(StudentPreferences(user_id=user.id, timezone="UTC"))
        db.commit()

        overview = build_dashboard_overview(db, user, "week")

        assert len(overview.skill_cards) == 4
        assert all(item.latest_score is None for item in overview.skill_cards)
        assert overview.daily.has_activity is False
        assert overview.vocabulary.total_saved == 0


def test_dashboard_keeps_partial_scores_and_source_series_separate() -> None:
    with _db() as db:
        now = datetime.now(timezone.utc)
        user = User(email="partial@example.com", full_name="Partial Student", password_hash="not-a-secret", target_band=7.0)
        db.add(user)
        db.flush()
        db.add(StudentPreferences(user_id=user.id, timezone="UTC"))
        db.add(PracticeSession(user_id=user.id, skill="writing", score=6.5, duration_seconds=900, completed_at=now, feedback={"evaluator_source": "writing_examiner", "assessment_status": "estimated", "improvements": ["Coherence"]}))
        db.add(PracticeSession(user_id=user.id, skill="speaking", score=None, duration_seconds=300, completed_at=now, feedback={"assessment_status": "feedback_only"}))
        db.add(LearningActivityEvent(user_id=user.id, event_type="session_completed", skill="writing", duration_seconds=900, occurred_at=now))
        db.add(LearningActivityEvent(user_id=user.id, event_type="writing_mistake", skill="writing", occurred_at=now, event_metadata={"category": "grammar", "evidence": "She have", "correction": "She has"}))
        db.commit()

        overview = build_dashboard_overview(db, user, "week")
        writing = next(item for item in overview.skill_cards if item.skill == "writing")
        speaking = next(item for item in overview.skill_cards if item.skill == "speaking")

        assert writing.latest_score == 6.5
        assert writing.latest_score_label == "LLM/criterion coaching estimate"
        assert writing.score_points[0].series_key == "criterion_estimate"
        assert speaking.latest_score is None
        assert overview.daily.mistakes_recorded == 1
        assert overview.recent_assessments[0].score_label == "No score returned" or overview.recent_assessments[0].score_label == "LLM/criterion coaching estimate"
