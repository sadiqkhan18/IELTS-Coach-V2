"""Explainable adaptive-learning plan generation from completed sessions."""

from __future__ import annotations

from collections import Counter, defaultdict
from datetime import date
from typing import Iterable

from app.models.practice_session import PracticeSession
from app.ai.model_router import get_model_provider
from app.schemas.adaptive import AdaptivePlanResponse, MistakeInsight, SkillInsight, StudyRecommendation

SKILLS = ("speaking", "writing", "reading", "listening")
SKILL_FOCUS = {
    "speaking": "fluency, pronunciation evidence, and developing answers",
    "writing": "task response, coherence, grammar, and precise vocabulary",
    "reading": "skimming, scanning, and evidence-based answers",
    "listening": "detail recognition, spelling, and note completion",
}
SKILL_ROUTES = {
    "speaking": "/speaking",
    "writing": "/practice?skill=writing",
    "reading": "/reading",
    "listening": "/listening",
}


def _average(scores: list[float]) -> float | None:
    return round(sum(scores) / len(scores), 1) if scores else None


def _mistake_bank(sessions: Iterable[PracticeSession]) -> list[MistakeInsight]:
    notes: Counter[tuple[str, str]] = Counter()
    for session in sessions:
        feedback = session.feedback or {}
        for category, key in (("grammar", "grammar_notes"), ("vocabulary", "vocabulary_notes")):
            for note in feedback.get(key, []) or []:
                if isinstance(note, str) and note.strip():
                    notes[(category, note.strip())] += 1
    return [
        MistakeInsight(category=category, message=message, occurrences=occurrences)
        for (category, message), occurrences in notes.most_common(8)
    ]


def _difficulty(average_score: float | None, target_band: float) -> str:
    if average_score is None or average_score + 1 < target_band:
        return "foundation"
    if average_score < target_band:
        return "intermediate"
    return "stretch"


def _ai_feedback(headline: str, weakest_skills: list[str], include_ai: bool) -> tuple[str, str]:
    fallback = f"{headline} Start with {', '.join(weakest_skills[:2]) or 'a balanced skill rotation'} and review one mistake after each session."
    if not include_ai:
        return fallback, "rule_based"
    try:
        result = get_model_provider().generate_json(
            f"Create concise supportive IELTS study feedback. Return JSON only: {{\"feedback\": \"...\"}}. Headline: {headline}. Weakest skills: {', '.join(weakest_skills)}. Do not assign an official score or invent student facts."
        )
        feedback = result.get("feedback")
        if isinstance(feedback, str) and feedback.strip():
            return feedback.strip(), "qwen3"
    except Exception:
        pass
    return fallback, "rule_based"


def build_adaptive_plan(
    sessions: list[PracticeSession],
    target_band: float,
    exam_date: date | None = None,
    daily_minutes: int = 30,
    include_ai: bool = False,
    activity_event_counts: dict[str, int] | None = None,
    grammar_context: list[str] | None = None,
) -> AdaptivePlanResponse:
    scores_by_skill: dict[str, list[float]] = defaultdict(list)
    for session in sessions:
        if session.skill in SKILLS and session.score is not None:
            scores_by_skill[session.skill].append(float(session.score))

    all_scores = [float(session.score) for session in sessions if session.score is not None]
    current_average = _average(all_scores)
    target_gap = round(max(target_band - current_average, 0), 1) if current_average is not None else None
    insights: list[SkillInsight] = []
    recommendations: list[StudyRecommendation] = []
    difficulty_by_skill: dict[str, str] = {}

    for skill in SKILLS:
        skill_scores = scores_by_skill[skill]
        average_score = _average(skill_scores)
        sessions_count = sum(1 for session in sessions if session.skill == skill)
        activity_events = max((activity_event_counts or {}).get(skill, 0), 0)
        if average_score is None:
            priority = "evidence pending" if activity_events else "start here"
            focus = f"Activity is recorded, but no scored {skill} session is available yet; review {SKILL_FOCUS[skill]}" if activity_events else f"No scored {skill} sessions yet; begin with {SKILL_FOCUS[skill]}"
            reason = f"You have {activity_events} recorded {skill} activit{'y' if activity_events == 1 else 'ies'}, but no scored session yet. Complete a focused response to establish a baseline." if activity_events else f"You have no scored {skill} practice yet. Build a baseline with a focused session."
            minutes = 25
        elif average_score < target_band:
            priority = "high priority" if target_band - average_score >= 1 else "steady practice"
            focus = f"Improve {SKILL_FOCUS[skill]}"
            reason = f"Your {skill} average is {average_score:.1f}, {target_band - average_score:.1f} band below your target."
            minutes = 25 if target_band - average_score >= 1 else 15
        else:
            priority = "maintain"
            focus = f"Maintain {SKILL_FOCUS[skill]}"
            reason = f"Your {skill} average is at or above your target; keep it consistent."
            minutes = 15
        insights.append(
            SkillInsight(
                skill=skill,
                sessions=sessions_count,
                activity_events=activity_events,
                average_score=average_score,
                gap_to_target=round(max(target_band - average_score, 0), 1) if average_score is not None else None,
                priority=priority,
                focus=focus,
            )
        )
        difficulty_by_skill[skill] = _difficulty(average_score, target_band)
        recommendations.append(
            StudyRecommendation(
                skill=skill,
                title=f"{skill.title()} {difficulty_by_skill[skill]} focus session",
                reason=reason,
                duration_minutes=minutes,
                route=SKILL_ROUTES[skill],
            )
        )

    recommendations.sort(key=lambda item: (0 if item.duration_minutes == 25 else 1, item.skill))
    if current_average is None:
        headline = "Build your baseline with one focused session in each skill."
    elif target_gap and target_gap > 0:
        headline = f"Your current average is {current_average:.1f}; focus on the highest-gap skills to reach {target_band:.1f}."
    else:
        headline = f"You are meeting your {target_band:.1f} target; use the plan to stay consistent."

    weakest = [item.skill for item in sorted(insights, key=lambda item: (item.average_score is not None, item.average_score if item.average_score is not None else -1))[:2]]
    mistakes = _mistake_bank(sessions)
    vocabulary_recommendations = [f"Review vocabulary note: {item.message}" for item in mistakes if item.category == "vocabulary"][:3]
    grammar_recommendations = [f"Practise Grammar Activity for this stored Writing/Speaking issue: {item}" for item in (grammar_context or [])][:3]
    grammar_recommendations.extend(f"Rewrite one example related to: {item.message}" for item in mistakes if item.category == "grammar")
    grammar_recommendations = grammar_recommendations[:3]
    pronunciation_recommendations = ["Complete one known-text Pronunciation Lab recording and review alignment timing."] if "speaking" in weakest else ["Maintain clear speech practice once this week."]
    spaced_repetition = [f"Review vocabulary mistake '{item.message}' today, in 3 days, and in 7 days." for item in mistakes if item.category == "vocabulary"][:3]
    days_until_exam = (exam_date - date.today()).days if exam_date else None
    effective_daily_minutes = max(daily_minutes, 45) if days_until_exam is not None and days_until_exam <= 14 else daily_minutes
    ai_feedback, ai_source = _ai_feedback(headline, weakest, include_ai)

    return AdaptivePlanResponse(
        target_band=target_band,
        current_average=current_average,
        target_gap=target_gap,
        headline=headline,
        skill_insights=insights,
        recommendations=recommendations,
        mistake_bank=mistakes,
        daily_goal_minutes=effective_daily_minutes,
        weekly_goal_minutes=effective_daily_minutes * 5,
        days_until_exam=max(days_until_exam, 0) if days_until_exam is not None else None,
        weakest_skills=weakest,
        adaptive_difficulty=difficulty_by_skill,
        vocabulary_recommendations=vocabulary_recommendations,
        grammar_recommendations=grammar_recommendations,
        pronunciation_recommendations=pronunciation_recommendations,
        spaced_repetition=spaced_repetition,
        ai_feedback=ai_feedback,
        ai_feedback_source=ai_source,
    )
