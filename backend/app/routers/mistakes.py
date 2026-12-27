"""Unified, user-owned mistake evidence without collapsing genuine attempts."""

from __future__ import annotations

from collections import Counter
from datetime import date, datetime, time, timezone
import re

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.ai_tutor import TutorConversation, TutorMessage
from app.models.learning_activity_event import LearningActivityEvent
from app.models.user import User
from app.schemas.intelligence import MistakeNotebookResponse, MistakeRecord
from app.services.security import get_current_user

router = APIRouter(prefix="/mistakes", tags=["mistakes"])
MISTAKE_EVENT_TYPES = ("writing_mistake", "writing_vocabulary", "speaking_mistake", "reading_mistake", "reading_word_retry", "listening_mistake", "grammar_mistake")
ROUTES = {"writing": "/writing", "speaking": "/speaking", "reading": "/reading", "listening": "/listening", "grammar": "/grammar", "tutor": "/tutor"}


def _fingerprint(skill: str, category: str, evidence: str, correction: str) -> str:
    value = "|".join((skill, category, evidence, correction)).casefold()
    return re.sub(r"\s+", " ", value).strip()


def _event_record(event: LearningActivityEvent, recurring: Counter[str]) -> MistakeRecord:
    metadata = event.event_metadata or {}
    skill = event.skill or "unknown"
    category = str(metadata.get("category") or metadata.get("error_category") or event.event_type.replace("_", " "))
    evidence = str(metadata.get("evidence") or metadata.get("student_answer") or metadata.get("recognized_word") or "Stored assessment evidence")
    correction = str(metadata.get("correction") or metadata.get("correct_answer") or metadata.get("expected_word") or "Review the original assessment feedback.")
    explanation = str(metadata.get("explanation") or metadata.get("transcript_evidence") or "Review this item in its original context.")
    fingerprint = _fingerprint(skill, category, evidence, correction)
    return MistakeRecord(id=f"event:{event.id}", skill=skill, category=category, evidence=evidence[:1_000], correction=correction[:1_000], explanation=explanation[:1_500], source_label=str(metadata.get("source") or event.event_type.replace("_", " ").title()), occurred_at=event.occurred_at, source_session_id=event.practice_session_id, source_route=ROUTES.get(skill, "/history"), reviewed=bool(metadata.get("reviewed")), recurring_count=max(recurring[fingerprint], 1), recording_url=None)


def _tutor_records(db: Session, user_id: int) -> list[MistakeRecord]:
    messages = db.scalars(select(TutorMessage).join(TutorConversation).where(TutorConversation.user_id == user_id).order_by(desc(TutorMessage.created_at)).limit(100)).all()
    records: list[MistakeRecord] = []
    for message in messages:
        corrections = message.corrections or []
        for index, correction in enumerate(corrections[:8]):
            if not isinstance(correction, dict):
                continue
            evidence = str(correction.get("original") or "Stored Tutor correction")
            replacement = str(correction.get("suggestion") or "Review the Tutor explanation")
            category = str(correction.get("category") or "tutor correction")
            records.append(MistakeRecord(id=f"tutor:{message.id}:{index}", skill="tutor", category=category, evidence=evidence[:1_000], correction=replacement[:1_000], explanation=str(correction.get("explanation") or "Review this correction in the Tutor conversation.")[:1_500], source_label="AI Tutor correction", occurred_at=message.created_at, source_session_id=None, source_route="/tutor", reviewed=False, recurring_count=1, recording_url=None))
    return records


@router.get("", response_model=MistakeNotebookResponse)
def list_mistakes(
    skill: str = Query(default="", max_length=20),
    category: str = Query(default="", max_length=80),
    reviewed: bool | None = Query(default=None),
    since: date | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> MistakeNotebookResponse:
    events = db.scalars(select(LearningActivityEvent).where(LearningActivityEvent.user_id == current_user.id, LearningActivityEvent.event_type.in_(MISTAKE_EVENT_TYPES)).order_by(desc(LearningActivityEvent.occurred_at)).limit(1_000)).all()
    recurring: Counter[str] = Counter()
    for event in events:
        metadata = event.event_metadata or {}
        recurring[_fingerprint(event.skill or "unknown", str(metadata.get("category") or metadata.get("error_category") or event.event_type), str(metadata.get("evidence") or metadata.get("student_answer") or metadata.get("recognized_word") or "Stored assessment evidence"), str(metadata.get("correction") or metadata.get("correct_answer") or metadata.get("expected_word") or "Review the original assessment feedback."))] += 1
    records = [_event_record(event, recurring) for event in events]
    records.extend(_tutor_records(db, current_user.id))
    if skill:
        records = [item for item in records if item.skill == skill]
    if category:
        records = [item for item in records if item.category.casefold() == category.casefold()]
    if reviewed is not None:
        records = [item for item in records if item.reviewed is reviewed]
    if since:
        boundary = datetime.combine(since, time.min, tzinfo=timezone.utc)
        records = [item for item in records if item.occurred_at >= boundary]
    records.sort(key=lambda item: item.occurred_at, reverse=True)
    records = records[:limit]
    return MistakeNotebookResponse(items=records, total=len(records), unresolved_count=sum(not item.reviewed for item in records), recurring_count=sum(item.recurring_count > 1 for item in records))


@router.patch("/{mistake_id}/reviewed", response_model=MistakeRecord)
def mark_reviewed(mistake_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> MistakeRecord:
    if not mistake_id.startswith("event:"):
        raise HTTPException(status_code=422, detail="Only persisted assessment mistake records can be marked reviewed")
    try:
        event_id = int(mistake_id.split(":", 1)[1])
    except ValueError as exc:
        raise HTTPException(status_code=422, detail="Invalid mistake identifier") from exc
    event = db.scalar(select(LearningActivityEvent).where(LearningActivityEvent.id == event_id, LearningActivityEvent.user_id == current_user.id, LearningActivityEvent.event_type.in_(MISTAKE_EVENT_TYPES)))
    if event is None:
        raise HTTPException(status_code=404, detail="Mistake record not found")
    metadata = dict(event.event_metadata or {})
    metadata["reviewed"] = True
    metadata["reviewed_at"] = datetime.now(timezone.utc).isoformat()
    event.event_metadata = metadata
    db.commit()
    db.refresh(event)
    events = db.scalars(select(LearningActivityEvent).where(LearningActivityEvent.user_id == current_user.id, LearningActivityEvent.event_type.in_(MISTAKE_EVENT_TYPES)).limit(1_000)).all()
    recurring: Counter[str] = Counter()
    for item in events:
        data = item.event_metadata or {}
        recurring[_fingerprint(item.skill or "unknown", str(data.get("category") or data.get("error_category") or item.event_type), str(data.get("evidence") or data.get("student_answer") or data.get("recognized_word") or "Stored assessment evidence"), str(data.get("correction") or data.get("correct_answer") or data.get("expected_word") or "Review the original assessment feedback."))] += 1
    return _event_record(event, recurring)
