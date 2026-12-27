from datetime import datetime, timezone

import pytest

from app.services.vocabulary_catalog import CATALOG, lookup_word
from app.services.vocabulary_scheduler import is_due, schedule_review


def test_catalog_is_local_and_has_reviewed_starter_count() -> None:
    assert len(CATALOG) >= 300
    assert len({entry.word for entry in CATALOG}) == len(CATALOG)
    assert lookup_word("analyse")["ipa"] is None


@pytest.mark.parametrize("response", ["again", "hard", "good", "easy"])
def test_scheduler_is_deterministic(response: str) -> None:
    now = datetime(2026, 1, 1, tzinfo=timezone.utc)
    first = schedule_review(response, 2, 2, 2, 0, now)
    second = schedule_review(response, 2, 2, 2, 0, now)
    assert first == second
    assert is_due(first["next_due_at"], now) is False


def test_easy_only_marks_mastery_after_repeated_clean_reviews() -> None:
    result = schedule_review("easy", 4, 4, 4, 0, datetime(2026, 1, 1, tzinfo=timezone.utc))
    assert result["review_state"] == "mastered"
