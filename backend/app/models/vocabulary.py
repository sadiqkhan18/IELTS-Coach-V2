"""User-owned vocabulary notebook and deterministic review records."""

from datetime import datetime, timezone
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, Integer, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base

if TYPE_CHECKING:
    from app.models.user import User


class StudentVocabulary(Base):
    __tablename__ = "student_vocabulary"
    __table_args__ = (UniqueConstraint("user_id", "word_key", "sense_key", name="uq_student_vocabulary_word_sense"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    word_key: Mapped[str] = mapped_column(String(160), index=True)
    sense_key: Mapped[str] = mapped_column(String(160), default="primary")
    word: Mapped[str] = mapped_column(String(160))
    personal_meaning: Mapped[str | None] = mapped_column(Text, nullable=True)
    personal_example: Mapped[str | None] = mapped_column(Text, nullable=True)
    tags: Mapped[list | None] = mapped_column(JSON, nullable=True)
    source_module: Mapped[str] = mapped_column(String(40), default="vocabulary")
    source_reference: Mapped[str | None] = mapped_column(String(160), nullable=True)
    source_context: Mapped[str | None] = mapped_column(Text, nullable=True)
    review_state: Mapped[str] = mapped_column(String(20), default="new", index=True)
    review_count: Mapped[int] = mapped_column(Integer, default=0)
    success_count: Mapped[int] = mapped_column(Integer, default=0)
    incorrect_count: Mapped[int] = mapped_column(Integer, default=0)
    interval_days: Mapped[int] = mapped_column(Integer, default=0)
    saved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), index=True)
    last_reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    next_due_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True, index=True)

    user: Mapped["User"] = relationship()
    reviews: Mapped[list["VocabularyReview"]] = relationship(back_populates="word_record", cascade="all, delete-orphan")


class VocabularyReview(Base):
    __tablename__ = "vocabulary_reviews"
    __table_args__ = (UniqueConstraint("user_id", "client_review_id", name="uq_vocabulary_review_client"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    vocabulary_id: Mapped[int] = mapped_column(ForeignKey("student_vocabulary.id", ondelete="CASCADE"), index=True)
    client_review_id: Mapped[str] = mapped_column(String(80))
    response: Mapped[str] = mapped_column(String(20))
    was_correct: Mapped[bool] = mapped_column(default=False)
    reviewed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), index=True)
    next_due_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))

    word_record: Mapped[StudentVocabulary] = relationship(back_populates="reviews")


class VocabularyQuizAttempt(Base):
    __tablename__ = "vocabulary_quiz_attempts"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    topic: Mapped[str] = mapped_column(String(80), default="all")
    quiz_kind: Mapped[str] = mapped_column(String(40), default="multiple_choice")
    total: Mapped[int] = mapped_column(Integer, default=0)
    score: Mapped[int] = mapped_column(Integer, default=0)
    answers: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), index=True)
