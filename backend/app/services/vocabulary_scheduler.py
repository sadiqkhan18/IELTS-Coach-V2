"""Deterministic, inspectable spaced-review policy."""

from datetime import datetime, timedelta, timezone


def schedule_review(response: str, review_count: int, current_interval: int, success_count: int = 0, incorrect_count: int = 0, now: datetime | None = None) -> dict[str, object]:
    now = now or datetime.now(timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=timezone.utc)
    response = response.lower()
    if response == "again":
        interval, state, due = 0, "learning", now + timedelta(minutes=10)
    elif response == "hard":
        interval, state, due = max(1, round(max(1, current_interval) * 1.5)), "learning", now + timedelta(days=max(1, round(max(1, current_interval) * 1.5)))
    elif response == "good":
        interval = 1 if review_count == 0 else max(2, current_interval * 2)
        state, due = "reviewing", now + timedelta(days=interval)
    elif response == "easy":
        interval = 4 if review_count == 0 else max(4, round(max(1, current_interval) * 2.5))
        state, due = "mastered" if review_count + 1 >= 5 and (success_count + 1) / (review_count + 1) >= 0.8 and incorrect_count == 0 else "reviewing", now + timedelta(days=interval)
    else:
        raise ValueError("Unsupported review response")
    return {"review_state": state, "interval_days": interval, "next_due_at": due}


def is_due(next_due_at: datetime | None, now: datetime | None = None) -> bool:
    if next_due_at is None:
        return True
    now = now or datetime.now(timezone.utc)
    if next_due_at.tzinfo is None:
        next_due_at = next_due_at.replace(tzinfo=timezone.utc)
    return next_due_at <= now
