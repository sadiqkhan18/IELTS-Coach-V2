from datetime import datetime, timedelta, timezone

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database.base import Base
from app.models import LearningActivityEvent, PracticeSession, StudentPreferences, User
from app.services.research_integration_service import (
    build_activity_support_report,
    build_phase06_research_sections,
    build_pronunciation_evidence,
    build_writing_research_summary,
)


def _db() -> Session:
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    return Session(engine)


def test_activity_report_is_fixed_cutoff_owned_and_excludes_future_records() -> None:
    cutoff = datetime(2026, 12, 27, 12, 0, tzinfo=timezone.utc)
    with _db() as db:
        owner = User(email="phase06-owner@example.com", full_name="Owner", password_hash="hash")
        other = User(email="phase06-other@example.com", full_name="Other", password_hash="hash")
        db.add_all([owner, other])
        db.flush()
        db.add(StudentPreferences(user_id=owner.id, timezone="UTC"))
        db.add_all([
            LearningActivityEvent(user_id=owner.id, event_type="practice", skill="reading", occurred_at=cutoff - timedelta(days=1)),
            LearningActivityEvent(user_id=owner.id, event_type="future", skill="reading", occurred_at=cutoff + timedelta(days=1)),
            LearningActivityEvent(user_id=other.id, event_type="other-user", skill="writing", occurred_at=cutoff - timedelta(days=1)),
            PracticeSession(user_id=owner.id, skill="writing", score=6.0, completed_at=cutoff - timedelta(hours=2), feedback={"score_available_at": (cutoff - timedelta(hours=1)).isoformat()}),
            PracticeSession(user_id=owner.id, skill="speaking", score=5.5, completed_at=cutoff - timedelta(hours=3), feedback={}),
            PracticeSession(user_id=owner.id, skill="listening", score=6.5, completed_at=cutoff - timedelta(hours=4), feedback={"score_available_at": (cutoff + timedelta(hours=1)).isoformat()}),
            PracticeSession(user_id=owner.id, skill="reading", score=7.0, completed_at=cutoff + timedelta(hours=1), feedback={"score_available_at": cutoff.isoformat()}),
        ])
        db.commit()

        first = build_activity_support_report(db, owner, cutoff)
        second = build_activity_support_report(db, owner, cutoff)

        assert first["eligible_event_count"] == 1
        assert first["eligible_session_count"] == 3
        assert first["eligible_scores_count"] == 1
        assert first["scored_session_count"] == 3
        assert first["scores_missing_availability_count"] == 1
        assert first["scores_available_after_cutoff_count"] == 1
        assert first["activity_only"] is False
        assert first["report_id"] == second["report_id"]
        assert first["immutable_cutoff"] is True
        assert "demographic" in first["explanation"]
        assert "score_available_at" in first["score_policy"]


def test_naive_cutoff_is_student_local_and_report_also_returns_utc() -> None:
    with _db() as db:
        user = User(email="phase06-timezone@example.com", full_name="Timezone Student", password_hash="hash")
        db.add(user)
        db.flush()
        db.add(StudentPreferences(user_id=user.id, timezone="Asia/Karachi"))
        db.add(LearningActivityEvent(user_id=user.id, event_type="practice", skill="reading", occurred_at=datetime(2026, 12, 27, 11, 59, tzinfo=timezone.utc)))
        db.commit()

        report = build_activity_support_report(db, user, datetime(2026, 12, 27, 17, 0))

        assert report["cutoff_timezone"] == "Asia/Karachi"
        assert report["cutoff_at_utc"].isoformat() == "2026-12-27T12:00:00+00:00"
        assert report["cutoff_at_local"].isoformat() == "2026-12-27T17:00:00+05:00"
        assert report["eligible_event_count"] == 1


def test_research_contracts_fail_safe_without_personal_predictions() -> None:
    pronunciation = build_pronunciation_evidence()
    writing = build_writing_research_summary()
    sections = build_phase06_research_sections()

    assert pronunciation["assessment_status"] == "NOT_ENOUGH_EVIDENCE"
    assert pronunciation["native_score"] is None
    assert pronunciation["score_range"] is None
    assert pronunciation["weakest_phonemes"] == []
    assert len(pronunciation["general_practice"]) == 39
    assert writing["task_type"] == "task2"
    assert writing["uncertainty_status"] == "NOT_VALIDATED"
    assert writing["production_activation"] is False
    assert sections["early_warning"]["metrics"]["production_activation"] is False
    assert sections["writing"]["metrics"]["uncertainty_status"] == "NOT_VALIDATED"

