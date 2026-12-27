"""Run bounded demonstrations against the actual Phase 06 research artifacts.

This script intentionally prints only model status, predictions, uncertainty, and
latency. It does not retrain, alter activation gates, or print secrets.
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.services.phase06_model_service import infer_early_warning, infer_pronunciation, infer_writing  # noqa: E402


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
ESSAY = ("Some people believe that independent study is more effective than classroom learning. "
         "I partly agree because learners can choose a useful pace and revisit difficult material. "
         "However, a classroom provides feedback, discussion, and accountability that are difficult "
         "to reproduce alone. A balanced approach combines planned self-study with regular teacher "
         "guidance. Learners should set measurable goals, keep an error notebook, and use practice "
         "results to select the next task. Teachers can then correct persistent grammar problems and "
         "help students compare ideas rather than memorise isolated answers. This combination supports "
         "independence without removing the social and corrective benefits of a course. " * 8)


def measured(label, function, *args):
    started = time.perf_counter()
    result = function(*args)
    result = dict(result)
    result["latency_ms"] = round((time.perf_counter() - started) * 1000, 2)
    print(json.dumps({"model": label, "result": result}, sort_keys=True))


def main() -> None:
    measured("early_warning", infer_early_warning, EARLY_FEATURES)
    measured("writing", infer_writing, ESSAY, "Some people believe independent study is better than classroom learning.")
    measured("pronunciation", infer_pronunciation, [0.0] * 768, "AA", 1.2)


if __name__ == "__main__":
    main()
