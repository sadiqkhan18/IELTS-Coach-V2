"""Export real completed practice sessions into the Phase 10 feature schema."""

from __future__ import annotations

import csv
import hashlib
from collections import defaultdict
from pathlib import Path
from typing import Iterable

from app.models.practice_session import PracticeSession


DATASET_COLUMNS = [
    "user_id", "skill", "completed_at", "prior_mean_score", "prior_recent_score",
    "prior_session_count", "prior_active_minutes", "duration_minutes", "target_band",
    "skill_code", "score", "target_met",
]
SKILL_CODES = {"reading": 1, "listening": 2, "writing": 3, "speaking": 4}


def build_training_rows(sessions: Iterable[PracticeSession], target_bands: dict[int, float]) -> list[dict[str, object]]:
    history: dict[tuple[int, str], list[tuple[float, int]]] = defaultdict(list)
    rows: list[dict[str, object]] = []
    ordered = sorted((session for session in sessions if session.score is not None), key=lambda item: item.completed_at)
    for session in ordered:
        skill = str(session.skill).lower()
        key = (int(session.user_id), skill)
        previous = history[key]
        if previous:
            previous_scores = [item[0] for item in previous]
            target_band = float(target_bands.get(int(session.user_id), 6.5))
            rows.append({
                "user_id": int(session.user_id), "skill": skill, "completed_at": session.completed_at.isoformat(),
                "prior_mean_score": sum(previous_scores) / len(previous_scores), "prior_recent_score": previous_scores[-1],
                "prior_session_count": len(previous), "prior_active_minutes": sum(item[1] for item in previous) / 60,
                "duration_minutes": int(session.duration_seconds or 0) / 60, "target_band": target_band,
                "skill_code": SKILL_CODES.get(skill, 0), "score": float(session.score),
                "target_met": int(float(session.score) >= target_band),
            })
        previous.append((float(session.score), int(session.duration_seconds or 0)))
    return rows


def write_training_csv(rows: list[dict[str, object]], destination: Path) -> Path:
    destination.parent.mkdir(parents=True, exist_ok=True)
    with destination.open("w", newline="", encoding="utf-8") as output:
        writer = csv.DictWriter(output, fieldnames=DATASET_COLUMNS)
        writer.writeheader()
        for row in rows:
            safe_row = dict(row)
            # Preserve learner grouping for a disjoint holdout without exporting
            # the database primary key into the offline training file.
            safe_row["user_id"] = hashlib.sha256(f"phase10-learner:{row['user_id']}".encode("utf-8")).hexdigest()[:16]
            writer.writerow(safe_row)
    return destination
