"""User-scoped consent checks for external AI processing."""

from sqlalchemy.orm import Session

from app.models.student_preferences import StudentPreferences


def has_cloud_ai_consent(db: Session, user_id: int) -> bool:
    if db is None or not hasattr(db, "get"):
        return False
    preferences = db.get(StudentPreferences, user_id)
    return bool(preferences and preferences.cloud_ai_consent)
