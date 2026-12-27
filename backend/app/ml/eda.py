"""Privacy-preserving exploratory summaries for an exported Phase 10 dataset."""

from __future__ import annotations

from typing import Any


def profile_frame(frame: Any) -> dict[str, Any]:
    """Return aggregate quality and distribution information without learner IDs."""
    required = ["skill", "score", "target_met", "duration_minutes"]
    missing = {column: int(frame[column].isnull().sum()) for column in required if column in frame.columns}
    return {
        "row_count": int(len(frame.index)),
        "column_count": int(len(frame.columns)),
        "missing_values": missing,
        "skill_counts": {str(key): int(value) for key, value in frame["skill"].value_counts().to_dict().items()},
        "score_summary": {key: round(float(value), 4) for key, value in frame["score"].describe()[["mean", "min", "max"]].to_dict().items()},
        "target_balance": {str(key): int(value) for key, value in frame["target_met"].value_counts().to_dict().items()},
        "duration_summary": {key: round(float(value), 4) for key, value in frame["duration_minutes"].describe()[["mean", "min", "max"]].to_dict().items()},
    }
