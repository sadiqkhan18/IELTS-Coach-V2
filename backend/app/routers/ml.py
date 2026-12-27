"""Protected Phase 10 ML capability diagnostics."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.user import User
from app.database.session import get_db
from app.models.practice_session import PracticeSession
from app.schemas.ml import MLStatusResponse, MLPredictionResponse
from app.schemas.intelligence import MLResearchStatus
from app.services.ml_service import MLService
from app.services.security import get_current_user

router = APIRouter(prefix="/ml", tags=["ml"])
ml_service = MLService()


@router.get("/status", response_model=MLStatusResponse)
def ml_status(_: User = Depends(get_current_user)) -> MLStatusResponse:
    return MLStatusResponse.model_validate(ml_service.status())


@router.get("/research", response_model=MLResearchStatus)
def ml_research(_: User = Depends(get_current_user)) -> MLResearchStatus:
    return MLResearchStatus.model_validate(ml_service.research_status())


@router.get("/predict", response_model=MLPredictionResponse)
def ml_predict(
    skill: str = Query(default="speaking", pattern="^(speaking|writing|reading|listening)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> MLPredictionResponse:
    sessions = list(db.scalars(select(PracticeSession).where(PracticeSession.user_id == current_user.id).order_by(PracticeSession.completed_at)).all())
    return MLPredictionResponse.model_validate(ml_service.predict_for_user(sessions, float(current_user.target_band), skill))
