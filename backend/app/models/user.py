"""Student account model."""

from datetime import datetime, timezone
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, Float, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base

if TYPE_CHECKING:
    from app.models.diagnostic import DiagnosticAssessment
    from app.models.learning_activity_event import LearningActivityEvent
    from app.models.practice_session import PracticeSession
    from app.models.student_preferences import StudentPreferences


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    full_name: Mapped[str] = mapped_column(String(120))
    password_hash: Mapped[str] = mapped_column(String(255))
    target_band: Mapped[float] = mapped_column(Float, default=6.5)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    practice_sessions: Mapped[list["PracticeSession"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    preferences: Mapped["StudentPreferences | None"] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    diagnostic_assessments: Mapped[list["DiagnosticAssessment"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    learning_events: Mapped[list["LearningActivityEvent"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
