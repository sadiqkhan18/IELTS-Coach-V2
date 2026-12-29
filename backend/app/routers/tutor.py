"""Authenticated AI Tutor conversation and bounded-agent endpoints."""

import re
from datetime import datetime, timezone
from time import perf_counter

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.ai_tutor import TutorConversation, TutorMessage
from app.models.student_preferences import StudentPreferences
from app.models.user import User
from app.schemas.ai import (
    TutorActionConfirmation,
    TutorActionResult,
    TutorConversationCreate,
    TutorConversationDetail,
    TutorConversationRead,
    TutorMessageCreate,
    TutorMessageRead,
    TutorQuizAnswerRequest,
    TutorQuizAnswerResult,
    TutorQuizRequest,
    TutorQuizResult,
    TutorLearningSummary,
)
from app.services.security import bearer_scheme, get_current_user
from app.services.cloud_consent import has_cloud_ai_consent
from app.services.cloud_quota import CloudQuotaExceeded, reserve_if_cloud_enabled
from app.services.tutor_service import _daily_summary, _is_simple_greeting, generate_quiz, serialize_message, tutor_service

router = APIRouter(prefix="/tutor", tags=["ai-tutor"])


def _get_tutor_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    started = perf_counter()
    user = get_current_user(credentials, db)
    request.state.tutor_auth_ms = round((perf_counter() - started) * 1000, 2)
    return user


def _read_conversation(conversation: TutorConversation) -> TutorConversationRead:
    return TutorConversationRead(
        id=conversation.id,
        title=conversation.title,
        personalization_enabled=conversation.personalization_enabled,
        created_at=conversation.created_at.isoformat(),
        updated_at=conversation.updated_at.isoformat(),
    )


def _owned_conversation(db: Session, conversation_id: int, user: User) -> TutorConversation:
    conversation = db.scalar(
        select(TutorConversation).where(TutorConversation.id == conversation_id, TutorConversation.user_id == user.id)
    )
    if conversation is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tutor conversation not found")
    return conversation


@router.post("/conversations", response_model=TutorConversationRead, status_code=status.HTTP_201_CREATED)
def create_conversation(
    payload: TutorConversationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(_get_tutor_user),
) -> TutorConversationRead:
    conversation = TutorConversation(
        user_id=current_user.id,
        title=(payload.title or "New tutor conversation").strip()[:160] or "New tutor conversation",
        personalization_enabled=payload.personalization_enabled,
    )
    db.add(conversation)
    db.commit()
    db.refresh(conversation)
    return _read_conversation(conversation)


@router.get("/conversations", response_model=list[TutorConversationRead])
def list_conversations(
    db: Session = Depends(get_db),
    current_user: User = Depends(_get_tutor_user),
) -> list[TutorConversationRead]:
    conversations = db.scalars(
        select(TutorConversation)
        .where(TutorConversation.user_id == current_user.id)
        .order_by(TutorConversation.updated_at.desc())
        .limit(30)
    ).all()
    return [_read_conversation(item) for item in conversations]


@router.get("/conversations/{conversation_id}", response_model=TutorConversationDetail)
def get_conversation(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(_get_tutor_user),
) -> TutorConversationDetail:
    conversation = _owned_conversation(db, conversation_id, current_user)
    return TutorConversationDetail(**_read_conversation(conversation).model_dump(), messages=[serialize_message(item) for item in conversation.messages])


@router.delete("/conversations/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_conversation(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(_get_tutor_user),
) -> None:
    conversation = _owned_conversation(db, conversation_id, current_user)
    db.delete(conversation)
    db.commit()


@router.post("/conversations/{conversation_id}/messages", response_model=TutorMessageRead, status_code=status.HTTP_201_CREATED)
def send_message(
    conversation_id: int,
    payload: TutorMessageCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(_get_tutor_user),
    request: Request = None,
    response: Response = None,
) -> TutorMessageRead:
    conversation = _owned_conversation(db, conversation_id, current_user)
    content = payload.content.strip()
    if not content:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Tutor messages cannot be blank")
    personalization = conversation.personalization_enabled if payload.personalization_enabled is None else payload.personalization_enabled
    user_message = TutorMessage(conversation_id=conversation.id, role="user", content=content)
    cloud_consent = has_cloud_ai_consent(db, current_user.id)
    if not _is_simple_greeting(content):
        try:
            reserve_if_cloud_enabled(db, current_user.id, cloud_consent)
        except CloudQuotaExceeded as exc:
            raise HTTPException(status_code=429, detail=str(exc), headers={"Retry-After": str(exc.retry_after_seconds)}) from exc
    history_started = perf_counter()
    recent_messages = list(db.scalars(
        select(TutorMessage)
        .where(TutorMessage.conversation_id == conversation.id)
        .order_by(TutorMessage.created_at.desc())
        .limit(6)
    ).all())
    history = [{"role": item.role, "content": item.content} for item in reversed(recent_messages)]
    history_ms = round((perf_counter() - history_started) * 1000, 2)
    db.add(user_message)
    if not recent_messages and conversation.title.strip().lower() == "new tutor conversation":
        conversation.title = re.sub(r"\s+", " ", content).strip(" .!?\n")[:72] or "Tutor conversation"
    result = tutor_service.reply(db, current_user, content, personalization, cloud_consent, payload.correction_preference, history)
    assistant_message = TutorMessage(
        conversation_id=conversation.id,
        role="assistant",
        content=result["content"],
        tool_names=result["tool_names"],
        sources=result["sources"],
        actions=result["actions"],
        quiz=result["quiz"],
        corrections=result.get("corrections", []),
        mode=result.get("mode", "free_conversation"),
        provider=result.get("source", "rule_based"),
        uncertainty=result.get("uncertainty"),
    )
    conversation.updated_at = datetime.now(timezone.utc)
    db.add(assistant_message)
    persistence_started = perf_counter()
    db.commit()
    db.refresh(assistant_message)
    timings = {
        **(result.get("timings_ms") or {}),
        "auth": float(getattr(getattr(request, "state", None), "tutor_auth_ms", 0.0)),
        "history": history_ms,
        "persistence": round((perf_counter() - persistence_started) * 1000, 2),
    }
    service_total = float((result.get("timings_ms") or {}).get("total", 0.0))
    timings["total"] = round(service_total + timings["auth"] + timings["history"] + timings["persistence"], 2)
    if response is not None:
        response.headers["X-Tutor-Timings-Ms"] = ";".join(f"{key}={value:.2f}" for key, value in timings.items())
        response.headers["X-Tutor-Total-Ms"] = f"{timings['total']:.2f}"
    serialized = serialize_message(assistant_message)
    serialized.timings_ms = timings
    return serialized


@router.get("/summaries/daily", response_model=TutorLearningSummary)
def daily_learning_summary(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> TutorLearningSummary:
    return TutorLearningSummary.model_validate(_daily_summary(db, current_user, "today"))


@router.get("/summaries/weekly", response_model=TutorLearningSummary)
def weekly_learning_summary(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> TutorLearningSummary:
    return TutorLearningSummary.model_validate(_daily_summary(db, current_user, "week"))


@router.post("/conversations/{conversation_id}/quiz", response_model=TutorQuizResult, status_code=status.HTTP_201_CREATED)
def create_quiz(
    conversation_id: int,
    payload: TutorQuizRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(_get_tutor_user),
) -> TutorQuizResult:
    conversation = _owned_conversation(db, conversation_id, current_user)
    quiz = generate_quiz(payload.topic)
    message = TutorMessage(
        conversation_id=conversation.id,
        role="assistant",
        content=f"Here is a short {quiz['title'].lower()}. Choose an answer for each question, then submit it for an explanation.",
        tool_names=["generate_grammar_quiz" if "grammar" in quiz["title"].lower() else "generate_vocabulary_quiz"],
        quiz=quiz,
    )
    conversation.updated_at = datetime.now(timezone.utc)
    db.add(message)
    db.commit()
    db.refresh(message)
    public_quiz = serialize_message(message).quiz or {}
    return TutorQuizResult(message_id=message.id, quiz=public_quiz)


@router.post("/messages/{message_id}/quiz-answer", response_model=TutorQuizAnswerResult)
def answer_quiz(
    message_id: int,
    payload: TutorQuizAnswerRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(_get_tutor_user),
) -> TutorQuizAnswerResult:
    message = db.scalar(
        select(TutorMessage)
        .join(TutorConversation)
        .where(TutorMessage.id == message_id, TutorConversation.user_id == current_user.id, TutorMessage.role == "assistant")
    )
    if message is None or not message.quiz:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tutor quiz not found")
    answer_key = message.quiz.get("answer_key", {})
    explanations = message.quiz.get("explanations", {})
    results = []
    for question_id, expected in answer_key.items():
        selected = payload.answers.get(question_id)
        results.append({"question_id": question_id, "correct": selected == expected, "selected": selected, "explanation": explanations.get(question_id, "Review the answer and try again.")})
    return TutorQuizAnswerResult(score=sum(1 for item in results if item["correct"]), total=len(results), results=results)


@router.post("/actions/confirm", response_model=TutorActionResult)
def confirm_action(
    payload: TutorActionConfirmation,
    db: Session = Depends(get_db),
    current_user: User = Depends(_get_tutor_user),
) -> TutorActionResult:
    if payload.action != "update_study_minutes":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This tutor action is not allowlisted")
    if not payload.confirmed:
        return TutorActionResult(applied=False, action=payload.action, message="No change was saved. Confirm the proposed study-minute update when you are ready.")
    if payload.value is None:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="A daily study-minute value is required")
    preferences = db.scalar(select(StudentPreferences).where(StudentPreferences.user_id == current_user.id))
    if preferences is None:
        preferences = StudentPreferences(user_id=current_user.id, preferred_study_minutes=payload.value)
        db.add(preferences)
    else:
        preferences.preferred_study_minutes = payload.value
    db.commit()
    return TutorActionResult(applied=True, action=payload.action, message=f"Your preferred daily study time is now {payload.value} minutes.")
