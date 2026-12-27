from types import SimpleNamespace

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database.base import Base
from app.models import CloudAIUsage, User  # noqa: F401
from app.services.cloud_quota import CloudQuotaExceeded, reserve_cloud_request


def test_cloud_quota_counts_requests_and_rejects_the_next_one(monkeypatch):
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        db.add(User(email="quota@example.com", full_name="Quota User", password_hash="hash"))
        db.commit()
        user = db.query(User).one()
        monkeypatch.setattr(
            "app.services.cloud_quota.get_settings",
            lambda: SimpleNamespace(
                groq_enabled=True,
                groq_api_key="test-secret",
                groq_daily_user_request_limit=1,
                groq_daily_global_request_limit=10,
                groq_daily_user_audio_seconds_limit=10,
            ),
        )

        usage = reserve_cloud_request(db, user.id, audio_seconds=2.5)

        assert usage is not None
        assert usage.request_count == 1
        assert usage.audio_seconds == 2.5
        with pytest.raises(CloudQuotaExceeded, match="daily cloud-AI request limit"):
            reserve_cloud_request(db, user.id)


def test_cloud_quota_is_inactive_when_groq_is_disabled(monkeypatch):
    monkeypatch.setattr(
        "app.services.cloud_quota.get_settings",
        lambda: SimpleNamespace(groq_enabled=False, groq_api_key=""),
    )

    assert reserve_cloud_request(None, 1) is None
