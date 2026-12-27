from types import SimpleNamespace

from app.services.adaptive_service import build_adaptive_plan


def test_adaptive_plan_prioritizes_unscored_skills_and_calculates_gap() -> None:
    sessions = [
        SimpleNamespace(skill="writing", score=5.5, feedback={"grammar_notes": ["Use articles more consistently."]}),
        SimpleNamespace(skill="writing", score=6.0, feedback={"grammar_notes": ["Use articles more consistently."], "vocabulary_notes": ["Avoid repetition."]}),
        SimpleNamespace(skill="speaking", score=7.0, feedback={}),
    ]

    plan = build_adaptive_plan(sessions, 6.5)

    assert plan.current_average == 6.2
    assert plan.target_gap == 0.3
    writing = next(item for item in plan.skill_insights if item.skill == "writing")
    assert writing.average_score == 5.8
    assert writing.priority == "steady practice"
    assert plan.mistake_bank[0].occurrences == 2


def test_empty_history_generates_baseline_recommendations() -> None:
    plan = build_adaptive_plan([], 6.5)

    assert plan.current_average is None
    assert plan.headline.startswith("Build your baseline")
    assert len(plan.recommendations) == 4
    assert all(item.priority == "start here" for item in plan.skill_insights)
