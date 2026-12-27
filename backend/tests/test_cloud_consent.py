from datetime import datetime

from app.schemas.diagnostic import PreferencesRead, PreferencesUpdate


def test_cloud_consent_defaults_to_local_only() -> None:
    payload = PreferencesUpdate()
    assert payload.cloud_ai_consent is None
    response = PreferencesRead(current_level=None, english_variant="british", preferred_study_minutes=30, timezone="UTC")
    assert response.cloud_ai_consent is False
    assert response.cloud_ai_consent_at is None


def test_preferences_read_accepts_a_consent_timestamp() -> None:
    timestamp = datetime(2026, 12, 25, 12, 0)
    response = PreferencesRead(
        current_level=None,
        english_variant="british",
        preferred_study_minutes=30,
        timezone="UTC",
        cloud_ai_consent=True,
        cloud_ai_consent_at=timestamp,
    )
    assert response.cloud_ai_consent is True
    assert response.cloud_ai_consent_at == timestamp
