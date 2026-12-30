"""Verify the three reviewed research artifacts copied into ``models/``.

This is a submission entry point. Production API behavior remains in
``backend/app/services/phase06_model_service.py`` and is reused unchanged.
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
os.environ.setdefault("PHASE06_MODEL_ROOT", str(ROOT / "models"))
sys.path.insert(0, str(ROOT / "backend"))

from app.services.phase06_model_service import (  # noqa: E402
    infer_early_warning,
    infer_pronunciation,
    infer_writing,
    manifest_status,
)


EARLY_FEATURES = {
    "total_clicks": 120.0,
    "active_days": 12.0,
    "unique_resources": 8.0,
    "interaction_count": 25.0,
    "first_active_day": 1.0,
    "max_daily_clicks": 24.0,
    "avg_clicks_per_active_day": 10.0,
    "week1_clicks": 25.0,
    "week2_clicks": 38.0,
    "week3_clicks": 31.0,
    "week4_clicks": 26.0,
    "active_weeks": 4.0,
    "days_since_last_activity": 4.0,
}

ESSAY = (
    "Some people believe that independent study is more effective than classroom learning. "
    "I partly agree because learners can choose a useful pace and revisit difficult material. "
    "However, a classroom provides feedback, discussion, and accountability that are difficult "
    "to reproduce alone. A balanced approach combines planned self-study with regular teacher "
    "guidance. Learners should set measurable goals, keep an error notebook, and use practice "
    "results to select the next task. Teachers can then correct persistent grammar problems and "
    "help students compare ideas rather than memorise isolated answers. "
) * 8


def main() -> None:
    results = {
        "status": manifest_status(),
        "early_warning": infer_early_warning(EARLY_FEATURES),
        "writing": infer_writing(
            ESSAY,
            "Some people believe independent study is better than classroom learning.",
        ),
        "pronunciation": infer_pronunciation([0.0] * 768, "AA", 1.2),
    }
    print(json.dumps(results, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
