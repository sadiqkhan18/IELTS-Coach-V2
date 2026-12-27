"""Authenticated student profile endpoints."""

from fastapi import APIRouter, Depends
from datetime import datetime, timezone
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.user import User
from app.models.student_preferences import StudentPreferences
from app.schemas.diagnostic import PreferencesRead, PreferencesUpdate
from app.schemas.user import UserRead, UserUpdate
from app.services.security import get_current_user

router = APIRouter(tags=["profile"])


@router.get("/me", response_model=UserRead)
def get_profile(current_user: User = Depends(get_current_user)) -> User:
    return current_user


@router.patch("/me", response_model=UserRead)
def update_profile(
    payload: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> User:
    if payload.full_name is not None:
        current_user.full_name = " ".join(payload.full_name.strip().split())
    if payload.target_band is not None:
        current_user.target_band = payload.target_band
    db.commit()
    db.refresh(current_user)
    return current_user


@router.get("/me/preferences", response_model=PreferencesRead)
def get_preferences(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> StudentPreferences:
    preferences = db.get(StudentPreferences, current_user.id)
    if preferences is None:
        preferences = StudentPreferences(user_id=current_user.id)
        db.add(preferences)
        db.commit()
        db.refresh(preferences)
    return preferences


@router.patch("/me/preferences", response_model=PreferencesRead)
def update_preferences(
    payload: PreferencesUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> StudentPreferences:
    preferences = db.get(StudentPreferences, current_user.id)
    if preferences is None:
        preferences = StudentPreferences(user_id=current_user.id)
        db.add(preferences)
    values = payload.model_dump(exclude_unset=True)
    for field, value in values.items():
        setattr(preferences, field, value)
    if "cloud_ai_consent" in values:
        preferences.cloud_ai_consent_at = datetime.now(timezone.utc) if values["cloud_ai_consent"] else None
    db.commit()
    db.refresh(preferences)
    return preferences
