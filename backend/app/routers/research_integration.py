"""Protected Phase 06 learner-support integration endpoints."""

from datetime import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.user import User
from app.schemas.research_integration import ActivitySupportReport
from app.services.research_integration_service import build_activity_support_report
from app.services.security import get_current_user

router = APIRouter(prefix="/learning-support", tags=["learning-support"])


@router.get("/report", response_model=ActivitySupportReport)
def learning_support_report(
    cutoff_at: datetime = Query(..., description="Fixed cutoff; naive values use the student's configured timezone."),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ActivitySupportReport:
    return ActivitySupportReport.model_validate(build_activity_support_report(db, current_user, cutoff_at))

