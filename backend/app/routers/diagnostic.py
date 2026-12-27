"""Diagnostic assessment endpoints."""

from fastapi import APIRouter, Depends
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.diagnostic import DiagnosticAssessment
from app.models.learning_activity_event import LearningActivityEvent
from app.models.user import User
from app.schemas.diagnostic import DiagnosticQuestion, DiagnosticResult, DiagnosticSubmission
from app.services.diagnostic_service import diagnostic_questions, grade_diagnostic
from app.services.security import get_current_user

router = APIRouter(prefix="/diagnostic", tags=["diagnostic"])


@router.get("/questions", response_model=list[DiagnosticQuestion])
def get_questions(_: User = Depends(get_current_user)) -> list[DiagnosticQuestion]:
    return diagnostic_questions()


@router.post("/submit", response_model=DiagnosticResult)
def submit_diagnostic(
    payload: DiagnosticSubmission,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DiagnosticResult:
    result = grade_diagnostic(payload.answers)
    assessment = DiagnosticAssessment(
        user_id=current_user.id,
        overall_band=result.overall_band,
        results=result.model_dump(),
    )
    db.add(assessment)
    db.flush()
    db.add(
        LearningActivityEvent(
            user_id=current_user.id,
            event_type="diagnostic_completed",
            duration_seconds=0,
            score=result.overall_band,
            event_metadata={"source": "diagnostic", "assessment_id": assessment.id},
        )
    )
    db.commit()
    db.refresh(assessment)
    result.assessment_id = assessment.id
    return result


@router.get("/latest", response_model=DiagnosticResult | None)
def latest_diagnostic(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DiagnosticResult | None:
    assessment = db.scalar(
        select(DiagnosticAssessment)
        .where(DiagnosticAssessment.user_id == current_user.id)
        .order_by(desc(DiagnosticAssessment.completed_at))
    )
    if assessment is None:
        return None
    result = DiagnosticResult.model_validate(assessment.results)
    result.assessment_id = assessment.id
    return result
