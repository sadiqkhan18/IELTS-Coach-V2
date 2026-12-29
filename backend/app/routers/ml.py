"""Protected Phase 10 ML capability diagnostics."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.user import User
from app.database.session import get_db
from app.models.practice_session import PracticeSession
from app.schemas.ml import EarlyWarningResearchInferenceRequest, MLStatusResponse, MLPredictionResponse, PronunciationResearchInferenceRequest, ResearchInferenceResponse, WritingResearchInferenceRequest
from app.schemas.intelligence import MLResearchStatus
from app.services.ml_service import MLService
from app.services.security import get_current_user
from app.services.phase06_model_service import Phase06ModelRuntimeError, infer_early_warning, infer_pronunciation, infer_writing, manifest_status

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


@router.get("/research/runtime-status")
def research_runtime_status(_: User = Depends(get_current_user)) -> dict[str, object]:
    """Show hash-verified archive availability without loading model binaries."""

    return {"research_only": True, "production_activation": False, "models": manifest_status()}


@router.post("/research/early-warning/infer", response_model=ResearchInferenceResponse)
def research_early_warning_infer(payload: EarlyWarningResearchInferenceRequest, _: User = Depends(get_current_user)) -> ResearchInferenceResponse:
    try:
        return ResearchInferenceResponse.model_validate(infer_early_warning(payload.features))
    except (FileNotFoundError, ValueError) as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    except Phase06ModelRuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc


@router.post("/research/writing/infer", response_model=ResearchInferenceResponse)
def research_writing_infer(payload: WritingResearchInferenceRequest, _: User = Depends(get_current_user)) -> ResearchInferenceResponse:
    try:
        return ResearchInferenceResponse.model_validate(infer_writing(payload.essay, payload.question))
    except (FileNotFoundError, ValueError) as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    except Phase06ModelRuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc


@router.post("/research/pronunciation/infer", response_model=ResearchInferenceResponse)
def research_pronunciation_infer(payload: PronunciationResearchInferenceRequest, _: User = Depends(get_current_user)) -> ResearchInferenceResponse:
    try:
        return ResearchInferenceResponse.model_validate(infer_pronunciation(payload.embedding, payload.base_phoneme, payload.duration_seconds))
    except (FileNotFoundError, ValueError) as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    except Phase06ModelRuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
