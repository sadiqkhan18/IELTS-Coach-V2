"""Bounded, deterministic aggregation for the authenticated student dashboard."""

from __future__ import annotations

from collections import Counter, defaultdict
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.models.ai_tutor import TutorConversation, TutorMessage
from app.models.library import BookBookmark, LibraryBook, ReadingProgress
from app.models.learning_activity_event import LearningActivityEvent
from app.models.practice_session import PracticeSession
from app.models.student_preferences import StudentPreferences
from app.models.user import User
from app.models.vocabulary import StudentVocabulary, VocabularyReview
from app.schemas.dashboard import DashboardSummary
from app.schemas.intelligence import (
    DashboardActivityPoint,
    DashboardAssessment,
    DashboardDailySummary,
    DashboardLibraryWidget,
    DashboardOverview,
    DashboardRecommendation,
    DashboardScorePoint,
    DashboardSkillCard,
    DashboardTutorWidget,
    DashboardVocabularyWidget,
)
from app.services.adaptive_service import build_adaptive_plan
from app.services.vocabulary_scheduler import is_due

SKILLS = ("speaking", "listening", "reading", "writing")
SKILL_ROUTES = {"speaking": "/speaking", "listening": "/listening", "reading": "/reading", "writing": "/writing"}
WINDOW_DAYS = {"today": 0, "week": 6, "30d": 29, "all": 3650}


def _utc(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)


def _local_bounds(now: datetime, timezone_name: str) -> tuple[datetime, datetime, ZoneInfo]:
    try:
        zone = ZoneInfo(timezone_name)
    except Exception:
        zone = ZoneInfo("UTC")
        timezone_name = "UTC"
    local_now = now.astimezone(zone)
    start = datetime.combine(local_now.date(), time.min, tzinfo=zone).astimezone(timezone.utc)
    return start, now, zone


def _score_label(session: PracticeSession) -> tuple[str, str, str]:
    feedback = session.feedback or {}
    source = str(feedback.get("evaluator_source") or (feedback.get("source") if isinstance(feedback, dict) else "") or "practice")
    status = str(feedback.get("assessment_status") or ("feedback_only" if session.score is None else "estimated"))
    if "answer_key" in source or "deterministic" in source:
        return "Objective accuracy-derived estimate", status, "objective_accuracy"
    if session.score is None:
        return "No score returned", status, "unscored"
    if source in {"writing_examiner", "speaking_examiner"} or "examiner" in source:
        return "LLM/criterion coaching estimate", status, "criterion_estimate"
    return "Scored practice result", status, "scored_practice"


def _session_title(session: PracticeSession) -> str:
    feedback = session.feedback or {}
    if feedback.get("task_type"):
        return f"{str(feedback['task_type']).replace('_', ' ').title()} assessment"
    if feedback.get("mode"):
        return f"{str(feedback['mode']).replace('_', ' ').title()} practice"
    if feedback.get("test_id") or feedback.get("mock_id"):
        return "Full section assessment"
    return f"{session.skill.title()} practice"


def _weaknesses(sessions: list[PracticeSession]) -> list[str]:
    values: list[str] = []
    for session in sessions[:4]:
        feedback = session.feedback or {}
        for key in ("improvements", "grammar_notes", "vocabulary_notes"):
            for item in feedback.get(key, []) or []:
                if isinstance(item, str) and item.strip() and item.strip() not in values:
                    values.append(item.strip())
    return values[:3]


def build_dashboard_overview(db: Session, current_user: User, window: str = "week") -> DashboardOverview:
    selected_window = window if window in WINDOW_DAYS else "week"
    now = datetime.now(timezone.utc)
    preferences = db.scalar(select(StudentPreferences).where(StudentPreferences.user_id == current_user.id))
    timezone_name = preferences.timezone if preferences else "UTC"
    today_start, _now, zone = _local_bounds(now, timezone_name)
    window_start = today_start - timedelta(days=WINDOW_DAYS[selected_window])

    sessions = list(db.scalars(
        select(PracticeSession)
        .where(PracticeSession.user_id == current_user.id, PracticeSession.completed_at >= window_start)
        .order_by(desc(PracticeSession.completed_at)).limit(200)
    ).all())
    historical_sessions = list(db.scalars(
        select(PracticeSession)
        .where(PracticeSession.user_id == current_user.id)
        .order_by(desc(PracticeSession.completed_at)).limit(500)
    ).all())
    events = list(db.scalars(
        select(LearningActivityEvent)
        .where(LearningActivityEvent.user_id == current_user.id, LearningActivityEvent.occurred_at >= window_start)
        .order_by(desc(LearningActivityEvent.occurred_at)).limit(500)
    ).all())
    all_events = list(db.scalars(
        select(LearningActivityEvent)
        .where(LearningActivityEvent.user_id == current_user.id)
        .order_by(desc(LearningActivityEvent.occurred_at)).limit(500)
    ).all())

    event_by_skill: dict[str, list[LearningActivityEvent]] = defaultdict(list)
    for event in events:
        if event.skill in SKILLS:
            event_by_skill[event.skill].append(event)
    session_by_skill: dict[str, list[PracticeSession]] = defaultdict(list)
    for session in historical_sessions:
        if session.skill in SKILLS:
            session_by_skill[session.skill].append(session)

    event_counts = {skill: len(event_by_skill[skill]) for skill in SKILLS}
    plan = build_adaptive_plan(historical_sessions, current_user.target_band, daily_minutes=preferences.preferred_study_minutes if preferences else 30, activity_event_counts=event_counts)
    plan_by_skill = {item.skill: item for item in plan.recommendations}
    skill_cards: list[DashboardSkillCard] = []
    for skill in SKILLS:
        skill_sessions = session_by_skill[skill]
        scored_points: list[DashboardScorePoint] = []
        for session in reversed(skill_sessions[:20]):
            if session.score is None:
                continue
            label, _status, series_key = _score_label(session)
            scored_points.append(DashboardScorePoint(score=float(session.score), completed_at=session.completed_at, label=label, series_key=series_key, source_session_id=session.id))
        latest = skill_sessions[0] if skill_sessions else None
        latest_label = _score_label(latest)[0] if latest and latest.score is not None else None
        recommendation = plan_by_skill[skill]
        skill_cards.append(DashboardSkillCard(
            skill=skill,
            latest_score=float(latest.score) if latest and latest.score is not None else None,
            latest_score_label=latest_label,
            latest_completed_at=latest.completed_at if latest else None,
            assessment_count=len(skill_sessions),
            activity_events=event_counts[skill],
            active_time_seconds=sum(max(event.duration_seconds or 0, 0) for event in event_by_skill[skill]),
            target_band=float(current_user.target_band),
            score_points=scored_points,
            weaknesses=_weaknesses(skill_sessions),
            recommendation_title=recommendation.title,
            recommendation_reason=recommendation.reason,
            recommendation_route=recommendation.route,
        ))

    local_days: list[date] = [today_start.astimezone(zone).date() - timedelta(days=index) for index in range(WINDOW_DAYS[selected_window] + 1 if selected_window != "all" else 30)]
    activity_series: list[DashboardActivityPoint] = []
    for day in reversed(local_days):
        day_events = [event for event in events if _utc(event.occurred_at) and _utc(event.occurred_at).astimezone(zone).date() == day]
        day_sessions = [session for session in sessions if _utc(session.completed_at) and _utc(session.completed_at).astimezone(zone).date() == day]
        activity_series.append(DashboardActivityPoint(date=day.isoformat(), event_count=len(day_events), completed_assessments=len(day_sessions), active_minutes=round(sum(max(item.duration_seconds or 0, 0) for item in day_events) / 60)))

    today_events = [event for event in all_events if _utc(event.occurred_at) and _utc(event.occurred_at) >= today_start]
    today_reviews = db.scalar(select(func.count(VocabularyReview.id)).where(VocabularyReview.user_id == current_user.id, VocabularyReview.reviewed_at >= today_start)) or 0
    daily_mistakes = sum(event.event_type.endswith("mistake") or event.event_type == "reading_word_retry" for event in today_events)
    vocabulary_records = list(db.scalars(select(StudentVocabulary).where(StudentVocabulary.user_id == current_user.id).limit(500)).all())
    review_count = db.scalar(select(func.count(VocabularyReview.id)).where(VocabularyReview.user_id == current_user.id)) or 0
    correct_reviews = db.scalar(select(func.count(VocabularyReview.id)).where(VocabularyReview.user_id == current_user.id, VocabularyReview.was_correct.is_(True))) or 0
    vocabulary = DashboardVocabularyWidget(total_saved=len(vocabulary_records), due_count=sum(is_due(item.next_due_at) for item in vocabulary_records), learning_count=sum(item.review_state in {"learning", "reviewing"} for item in vocabulary_records), mastered_count=sum(item.review_state == "mastered" for item in vocabulary_records), accuracy=round(correct_reviews / review_count * 100, 1) if review_count else None, reviewed_count=int(review_count))

    library_row = db.execute(
        select(LibraryBook, ReadingProgress)
        .join(ReadingProgress, ReadingProgress.book_id == LibraryBook.id)
        .where(ReadingProgress.user_id == current_user.id)
        .order_by(desc(ReadingProgress.last_opened_at)).limit(1)
    ).first()
    library = DashboardLibraryWidget(book_id=None, title=None, last_page=None, page_count=None, progress_percent=None, saved_word_count=sum(item.source_module == "library" for item in vocabulary_records), bookmark_count=0, reader_route=None)
    if library_row:
        book, progress = library_row
        pages = progress.pages_visited if isinstance(progress.pages_visited, list) else []
        bookmark_count = db.scalar(select(func.count(BookBookmark.id)).where(BookBookmark.user_id == current_user.id, BookBookmark.book_id == book.id)) or 0
        library = DashboardLibraryWidget(book_id=book.id, title=book.title, last_page=progress.last_page, page_count=book.page_count, progress_percent=round(len(set(pages)) / max(book.page_count, 1) * 100), saved_word_count=library.saved_word_count, bookmark_count=int(bookmark_count), reader_route=f"/library/reader/{book.id}")

    conversation = db.scalar(select(TutorConversation).where(TutorConversation.user_id == current_user.id).order_by(desc(TutorConversation.updated_at)).limit(1))
    tutor = DashboardTutorWidget(conversation_id=conversation.id if conversation else None, title=conversation.title if conversation else None, last_updated_at=conversation.updated_at if conversation else None)
    recommendations = [DashboardRecommendation(title=item.title, reason=item.reason, route=item.route, duration_minutes=item.duration_minutes, source="rule_based") for item in plan.recommendations[:4]]
    recent = [DashboardAssessment(id=session.id, skill=session.skill, title=_session_title(session), source=str((session.feedback or {}).get("evaluator_source") or "stored practice record"), assessment_status=str((session.feedback or {}).get("assessment_status") or ("estimated" if session.score is not None else "feedback_only")), score=float(session.score) if session.score is not None else None, score_label=_score_label(session)[0], completed_at=session.completed_at, route=SKILL_ROUTES[session.skill]) for session in historical_sessions[:8]]
    first_name = current_user.full_name.split()[0] if current_user.full_name else "there"
    local_hour = now.astimezone(zone).hour
    greeting = "Good morning" if local_hour < 12 else "Good afternoon" if local_hour < 18 else "Good evening"
    return DashboardOverview(user_name=current_user.full_name, greeting=f"{greeting}, {first_name}.", target_band=float(current_user.target_band), timezone=timezone_name, window=selected_window, window_start=window_start, daily=DashboardDailySummary(activities_completed=sum(event.event_type == "session_completed" for event in today_events), skills_practised=sorted({event.skill for event in today_events if event.skill in SKILLS}), mistakes_recorded=int(daily_mistakes), vocabulary_reviews_completed=int(today_reviews), reading_pages_visited=0, has_activity=bool(today_events)), skill_cards=skill_cards, activity_series=activity_series, recent_assessments=recent, vocabulary=vocabulary, library=library, tutor=tutor, recommendations=recommendations)
