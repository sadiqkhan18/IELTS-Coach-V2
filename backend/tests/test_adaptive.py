from datetime import date, datetime, timedelta, timezone
from types import SimpleNamespace

from app.services.adaptive_service import build_adaptive_plan


def _session(skill: str, score: float, feedback: dict | None = None) -> SimpleNamespace:
    return SimpleNamespace(
        skill=skill,
        score=score,
        duration_seconds=900,
        completed_at=datetime.now(timezone.utc),
        feedback=feedback or {},
    )


def test_adaptive_plan_produces_skill_gaps_goals_and_safe_feedback() -> None:
    plan = build_adaptive_plan(
        [_session("speaking", 5.5, {"grammar_notes": ["Review articles"], "vocabulary_notes": ["Use more precise collocations"]})],
        target_band=7.0,
        exam_date=date.today() + timedelta(days=10),
        daily_minutes=20,
    )

    assert plan.daily_goal_minutes == 45
    assert plan.weekly_goal_minutes == 225
    assert plan.days_until_exam == 10
    assert plan.weakest_skills[0] == "writing"
    assert plan.adaptive_difficulty["speaking"] == "foundation"
    assert plan.grammar_recommendations
    assert plan.vocabulary_recommendations
    assert plan.pronunciation_recommendations
    assert plan.ai_feedback_source == "rule_based"


def test_adaptive_plan_never_requires_qwen_for_the_default_path() -> None:
    plan = build_adaptive_plan([], target_band=6.5)

    assert plan.ai_feedback
    assert plan.ai_feedback_source == "rule_based"
    assert all(item.duration_minutes >= 15 for item in plan.recommendations)


def test_adaptive_plan_labels_unscored_activity_as_evidence_pending() -> None:
    plan = build_adaptive_plan([], target_band=6.5, activity_event_counts={"reading": 2})

    reading = next(item for item in plan.skill_insights if item.skill == "reading")
    assert reading.activity_events == 2
    assert reading.sessions == 0
    assert reading.average_score is None
    assert reading.priority == "evidence pending"
    assert "no scored reading session" in reading.focus
