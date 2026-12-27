"""Health and readiness endpoints."""

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database.session import get_db

router = APIRouter(tags=["system"])


class HealthResponse(BaseModel):
    status: str
    service: str
    message: str
    version: str


class ReadinessResponse(BaseModel):
    status: str
    database: str
    ollama_configured: bool
    version: str


@router.get("/health", response_model=HealthResponse, summary="Check API health")
def health_check() -> HealthResponse:
    """Return a lightweight liveness response for local and deployment checks."""

    settings = get_settings()
    return HealthResponse(
        status="ok",
        service="ielts-coach-api",
        message="IELTS-Coach backend is running",
        version=settings.api_version,
    )


@router.get("/ready", response_model=ReadinessResponse, summary="Check API dependencies")
def readiness_check(db: Session = Depends(get_db)) -> ReadinessResponse:
    """Check that the configured PostgreSQL connection can execute a read-only query."""

    settings = get_settings()
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database is not ready") from exc
    return ReadinessResponse(
        status="ready",
        database="postgresql",
        ollama_configured=bool(settings.ollama_base_url and settings.ollama_model),
        version=settings.api_version,
    )
