"""Task-aware IELTS Writing Examiner endpoints."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session
from datetime import datetime, timezone

from app.database.session import get_db
from app.models.learning_activity_event import LearningActivityEvent
from app.models.practice_session import PracticeSession
from app.models.user import User
from app.schemas.practice import PracticeSessionRead
from app.schemas.research_integration import WritingResearchSummary
from app.schemas.writing import (
    WritingAnalysisRequest, WritingAnalysisResponse, WritingExaminerRequest, WritingExaminerResponse,
    WritingCatalogResponse, WritingMistakeRead, WritingMockRequest, WritingMockResponse, WritingMockTaskResult,
    WritingVocabularyRead, WritingVocabularyRequest,
)
from app.services.security import get_current_user
from app.services.cloud_consent import has_cloud_ai_consent
from app.services.cloud_quota import CloudQuotaExceeded, reserve_if_cloud_enabled
from app.services.writing_examiner_service import (
    TASK_MINIMUMS,
    analyze_writing_draft,
    combine_writing_evaluations,
    evaluate_writing_response,
    word_count,
)
from app.services.writing_catalog import get_writing_catalog
from app.services.vocabulary_catalog import upsert_vocabulary_record
from app.services.research_integration_service import build_writing_research_summary

router = APIRouter(prefix="/writing", tags=["writing"])


@router.get("/catalog", response_model=WritingCatalogResponse)
def writing_catalog(_: User = Depends(get_current_user)) -> WritingCatalogResponse:
    return WritingCatalogResponse.model_validate(get_writing_catalog())


@router.get("/research", response_model=WritingResearchSummary)
def writing_research(_: User = Depends(get_current_user)) -> WritingResearchSummary:
    """Expose the Task 2 research gate without scoring the live draft."""

    return WritingResearchSummary.model_validate(build_writing_research_summary())


def _persist_writing_mistakes(db: Session, user_id: int, session_id: int, task_type: str, writing_type: str, prompt: str, response: str, revision: int = 0) -> None:
    analysis = analyze_writing_draft(task_type, writing_type, prompt, response, revision)
    for annotation in analysis.get("annotations", []):
        db.add(LearningActivityEvent(
            user_id=user_id,
            event_type="writing_mistake",
            skill="writing",
            activity_id=f"writing-mistake-{task_type}-{annotation.get('start')}-{annotation.get('end')}",
            practice_session_id=session_id,
            event_metadata={
                "task_type": task_type, "writing_type": writing_type, "prompt": prompt,
                "category": annotation.get("category", "unknown"), "evidence": annotation.get("original", ""),
                "correction": annotation.get("suggestion", ""), "explanation": annotation.get("explanation", ""),
                "character_start": annotation.get("start"), "character_end": annotation.get("end"),
                "revision": revision, "state": "confirmed", "source": "writing_examiner",
            },
        ))


@router.get("/mistakes", response_model=list[WritingMistakeRead])
def writing_mistakes(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> list[WritingMistakeRead]:
    events = db.scalars(select(LearningActivityEvent).where(
        LearningActivityEvent.user_id == current_user.id,
        LearningActivityEvent.skill == "writing",
        LearningActivityEvent.event_type.in_(["writing_mistake", "writing_vocabulary"]),
    ).order_by(LearningActivityEvent.occurred_at.desc()).limit(50)).all()
    return [WritingMistakeRead(id=event.id, session_id=event.practice_session_id, task_type=event.event_metadata.get("task_type"), category=event.event_metadata.get("category", "vocabulary"), evidence=event.event_metadata.get("evidence", ""), correction=event.event_metadata.get("correction", ""), explanation=event.event_metadata.get("explanation", ""), state=event.event_metadata.get("state", "confirmed"), occurred_at=event.occurred_at.isoformat()) for event in events]


@router.post("/vocabulary", response_model=WritingVocabularyRead, status_code=201)
def save_writing_vocabulary(payload: WritingVocabularyRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> WritingVocabularyRead:
    word = payload.word.strip()
    context = payload.context.strip()
    event = LearningActivityEvent(
        user_id=current_user.id, event_type="writing_vocabulary", skill="writing",
        activity_id=f"writing-vocabulary-{word.casefold()}",
        event_metadata={"category": "vocabulary", "evidence": word, "correction": "Review this word in the saved writing context.", "context": context[:500], "state": "saved"},
    )
    db.add(event)
    upsert_vocabulary_record(db, current_user.id, word, "writing", context)
    db.commit()
    db.refresh(event)
    return WritingVocabularyRead(id=event.id, word=word, context=context, state="saved")


@router.post("/analyze-draft", response_model=WritingAnalysisResponse)
def analyze_draft(
    payload: WritingAnalysisRequest,
    _: User = Depends(get_current_user),
) -> WritingAnalysisResponse:
    """Return revision-aware surface feedback for the Writing editor.

    This endpoint never mutates the student's response. Full examiner
    evaluation remains an explicit submit/review action.
    """

    return WritingAnalysisResponse.model_validate(
        analyze_writing_draft(
            payload.task_type,
            payload.writing_type,
            payload.prompt,
            payload.response_text,
            payload.revision,
            payload.include_estimate,
        )
    )


@router.post("/evaluate", response_model=WritingExaminerResponse, status_code=201)
def evaluate_writing(
    payload: WritingExaminerRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> WritingExaminerResponse:
    if payload.attempt_id and hasattr(db, "scalar"):
        existing = db.scalar(select(PracticeSession).where(
            PracticeSession.user_id == current_user.id,
            PracticeSession.skill == "writing",
        ).order_by(PracticeSession.completed_at.desc()))
        if existing and (existing.feedback or {}).get("attempt_id") == payload.attempt_id:
            return WritingExaminerResponse(
                task_type=payload.task_type,
                word_count=word_count(existing.response_text or ""),
                minimum_words=TASK_MINIMUMS[payload.task_type],
                feedback=existing.feedback or {},
                session=PracticeSessionRead.model_validate(existing),
            )
    count = word_count(payload.response_text)
    if count < TASK_MINIMUMS[payload.task_type] and not payload.practice_mode:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=(f"{payload.task_type.replace('task', 'Task ')} requires at least {TASK_MINIMUMS[payload.task_type]} words before evaluation."),
        )
    cloud_consent = has_cloud_ai_consent(db, current_user.id)
    try:
        reserve_if_cloud_enabled(db, current_user.id, cloud_consent)
    except CloudQuotaExceeded as exc:
        raise HTTPException(status_code=429, detail=str(exc), headers={"Retry-After": str(exc.retry_after_seconds)}) from exc
    _, evaluation = evaluate_writing_response(payload.task_type, payload.prompt, payload.response_text, cloud_consent)
    minimum_reached = count >= TASK_MINIMUMS[payload.task_type]
    score_available_at = datetime.now(timezone.utc).isoformat() if minimum_reached and evaluation.overall_band is not None else None
    criteria = evaluation.as_dict().get("criteria", [])
    if not minimum_reached:
        criteria = [
            {**criterion, "score": None, "comment": "Criterion scores are withheld until the IELTS task minimum is reached."}
            for criterion in criteria
        ]
    feedback = {
        **evaluation.as_dict(),
        "overall_band": evaluation.overall_band if minimum_reached else None,
        "criteria": criteria,
        "summary": evaluation.summary if minimum_reached else f"Feedback is available for this {payload.task_type.replace('task', 'Task ')} practice response. A complete band estimate is withheld until {TASK_MINIMUMS[payload.task_type]} words are present.",
        "assessment_id": f"writing-{payload.task_type}",
        "assessment_type": f"writing_{payload.task_type}",
        "scoring_method": evaluation.evaluator_source,
        "assessment_status": "estimated" if minimum_reached and evaluation.overall_band is not None else "feedback_only",
        "uncertainty": "This is a coaching estimate, not an official IELTS result." if minimum_reached and evaluation.overall_band is not None else f"Feedback only: the response has not reached the {TASK_MINIMUMS[payload.task_type]}-word IELTS task minimum.",
        "score_available_at": score_available_at,
        "attempt_id": payload.attempt_id,
    }
    session = PracticeSession(
        user_id=current_user.id,
        skill="writing",
        score=feedback["overall_band"],
        duration_seconds=payload.duration_seconds,
        response_text=payload.response_text.strip(),
        feedback=feedback,
    )
    db.add(session)
    db.flush()
    db.add(
        LearningActivityEvent(
            user_id=current_user.id,
            event_type="session_completed",
            skill="writing",
            activity_id=f"writing-examiner-{payload.task_type}",
            practice_session_id=session.id,
            duration_seconds=payload.duration_seconds,
            score=feedback["overall_band"],
            event_metadata={"source": "writing_examiner", "task_type": payload.task_type, "word_count": count, "attempt_id": payload.attempt_id},
        )
    )
    _persist_writing_mistakes(db, current_user.id, session.id, payload.task_type, payload.writing_type, payload.prompt, payload.response_text)
    db.commit()
    db.refresh(session)
    return WritingExaminerResponse(
        task_type=payload.task_type,
        word_count=count,
        minimum_words=TASK_MINIMUMS[payload.task_type],
        feedback=feedback,
        session=PracticeSessionRead.model_validate(session),
    )


@router.post("/mock/evaluate", response_model=WritingMockResponse, status_code=201)
def evaluate_writing_mock(
    payload: WritingMockRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> WritingMockResponse:
    cloud_consent = has_cloud_ai_consent(db, current_user.id)
    try:
        reserve_if_cloud_enabled(db, current_user.id, cloud_consent)
    except CloudQuotaExceeded as exc:
        raise HTTPException(status_code=429, detail=str(exc), headers={"Retry-After": str(exc.retry_after_seconds)}) from exc
    task1_count, task1 = evaluate_writing_response("task1", payload.task1.prompt, payload.task1.response_text, cloud_consent)
    task2_count, task2 = evaluate_writing_response("task2", payload.task2.prompt, payload.task2.response_text, cloud_consent)
    minimums_reached = task1_count >= TASK_MINIMUMS["task1"] and task2_count >= TASK_MINIMUMS["task2"]
    if minimums_reached:
        combined = combine_writing_evaluations(task1, task2)
        feedback = {**combined.as_dict(), "assessment_status": "estimated", "uncertainty": "This is a coaching estimate from two task reviews, not an official IELTS score.", "assessment_id": "writing-full-mock", "assessment_type": "writing_full_mock", "scoring_method": combined.evaluator_source, "score_available_at": datetime.now(timezone.utc).isoformat() if combined.overall_band is not None else None}
        combined_band = combined.overall_band
    else:
        missing = []
        if task1_count < TASK_MINIMUMS["task1"]: missing.append(f"Task 1 needs {TASK_MINIMUMS['task1'] - task1_count} more words")
        if task2_count < TASK_MINIMUMS["task2"]: missing.append(f"Task 2 needs {TASK_MINIMUMS['task2'] - task2_count} more words")
        feedback = {"overall_band": None, "summary": "Both tasks were reviewed, but no combined estimate is shown until the minimum evidence is present: " + "; ".join(missing) + ".", "criteria": [{"name": name, "score": None, "comment": "A combined criterion score is withheld until both task minimums are reached."} for name in ["Task achievement / response", "Coherence and cohesion", "Lexical resource", "Grammatical range and accuracy"]], "strengths": ["The mock was submitted and each task received separate feedback."], "improvements": missing, "grammar_notes": [], "vocabulary_notes": [], "evaluator_source": "writing-mock-combined", "assessment_status": "feedback_only", "uncertainty": "This report is feedback only because one or both responses were below the suggested minimum word count.", "assessment_id": "writing-full-mock", "assessment_type": "writing_full_mock", "scoring_method": "two_task_combined_ielts_threshold", "score_available_at": None}
        combined_band = None
    session = PracticeSession(
        user_id=current_user.id,
        skill="writing",
        score=combined_band,
        duration_seconds=payload.duration_seconds,
        response_text=(f"[Task 1]\n{payload.task1.response_text.strip()}\n\n"
                       f"[Task 2]\n{payload.task2.response_text.strip()}"),
        feedback={
            **feedback,
            "mock": True,
            "task1": {"word_count": task1_count, "minimum_words": TASK_MINIMUMS["task1"], "feedback": task1.as_dict()},
            "task2": {"word_count": task2_count, "minimum_words": TASK_MINIMUMS["task2"], "feedback": task2.as_dict()},
        },
    )
    db.add(session)
    db.flush()
    db.add(LearningActivityEvent(
        user_id=current_user.id,
        event_type="session_completed",
        skill="writing",
        activity_id="writing-full-mock",
        practice_session_id=session.id,
        duration_seconds=payload.duration_seconds,
        score=combined_band,
        event_metadata={"source": "writing_mock", "writing_type": payload.writing_type, "task1_word_count": task1_count, "task2_word_count": task2_count, "minimums_reached": minimums_reached},
    ))
    _persist_writing_mistakes(db, current_user.id, session.id, "task1", payload.writing_type, payload.task1.prompt, payload.task1.response_text)
    _persist_writing_mistakes(db, current_user.id, session.id, "task2", payload.writing_type, payload.task2.prompt, payload.task2.response_text)
    db.commit()
    db.refresh(session)
    return WritingMockResponse(
        task1=WritingMockTaskResult(word_count=task1_count, minimum_words=TASK_MINIMUMS["task1"], feedback=task1.as_dict()),
        task2=WritingMockTaskResult(word_count=task2_count, minimum_words=TASK_MINIMUMS["task2"], feedback=task2.as_dict()),
        combined_band=combined_band,
        combined_feedback=feedback,
        session=PracticeSessionRead.model_validate(session),
    )
