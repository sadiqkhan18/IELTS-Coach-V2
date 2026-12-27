"""Add the user-owned Vocabulary Builder notebook and review records."""

from alembic import op
import sqlalchemy as sa


revision = "0008_vocabulary_builder"
down_revision = "0007_tutor_agent_fields"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "student_vocabulary",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("word_key", sa.String(length=160), nullable=False),
        sa.Column("sense_key", sa.String(length=160), nullable=False, server_default="primary"),
        sa.Column("word", sa.String(length=160), nullable=False),
        sa.Column("personal_meaning", sa.Text(), nullable=True),
        sa.Column("personal_example", sa.Text(), nullable=True),
        sa.Column("tags", sa.JSON(), nullable=True),
        sa.Column("source_module", sa.String(length=40), nullable=False, server_default="vocabulary"),
        sa.Column("source_reference", sa.String(length=160), nullable=True),
        sa.Column("source_context", sa.Text(), nullable=True),
        sa.Column("review_state", sa.String(length=20), nullable=False, server_default="new"),
        sa.Column("review_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("success_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("incorrect_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("interval_days", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("saved_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("next_due_at", sa.DateTime(timezone=True), nullable=True),
        sa.UniqueConstraint("user_id", "word_key", "sense_key", name="uq_student_vocabulary_word_sense"),
    )
    op.create_index("ix_student_vocabulary_user_id", "student_vocabulary", ["user_id"])
    op.create_index("ix_student_vocabulary_word_key", "student_vocabulary", ["word_key"])
    op.create_index("ix_student_vocabulary_review_state", "student_vocabulary", ["review_state"])
    op.create_index("ix_student_vocabulary_next_due_at", "student_vocabulary", ["next_due_at"])
    op.create_table(
        "vocabulary_reviews",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("vocabulary_id", sa.Integer(), sa.ForeignKey("student_vocabulary.id", ondelete="CASCADE"), nullable=False),
        sa.Column("client_review_id", sa.String(length=80), nullable=False),
        sa.Column("response", sa.String(length=20), nullable=False),
        sa.Column("was_correct", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("next_due_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("user_id", "client_review_id", name="uq_vocabulary_review_client"),
    )
    op.create_index("ix_vocabulary_reviews_user_id", "vocabulary_reviews", ["user_id"])
    op.create_index("ix_vocabulary_reviews_vocabulary_id", "vocabulary_reviews", ["vocabulary_id"])
    op.create_index("ix_vocabulary_reviews_reviewed_at", "vocabulary_reviews", ["reviewed_at"])
    op.create_table(
        "vocabulary_quiz_attempts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("topic", sa.String(length=80), nullable=False, server_default="all"),
        sa.Column("quiz_kind", sa.String(length=40), nullable=False, server_default="multiple_choice"),
        sa.Column("total", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("score", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("answers", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_vocabulary_quiz_attempts_user_id", "vocabulary_quiz_attempts", ["user_id"])
    op.create_index("ix_vocabulary_quiz_attempts_created_at", "vocabulary_quiz_attempts", ["created_at"])


def downgrade() -> None:
    op.drop_index("ix_vocabulary_quiz_attempts_created_at", table_name="vocabulary_quiz_attempts")
    op.drop_index("ix_vocabulary_quiz_attempts_user_id", table_name="vocabulary_quiz_attempts")
    op.drop_table("vocabulary_quiz_attempts")
    op.drop_index("ix_vocabulary_reviews_reviewed_at", table_name="vocabulary_reviews")
    op.drop_index("ix_vocabulary_reviews_vocabulary_id", table_name="vocabulary_reviews")
    op.drop_index("ix_vocabulary_reviews_user_id", table_name="vocabulary_reviews")
    op.drop_table("vocabulary_reviews")
    op.drop_index("ix_student_vocabulary_next_due_at", table_name="student_vocabulary")
    op.drop_index("ix_student_vocabulary_review_state", table_name="student_vocabulary")
    op.drop_index("ix_student_vocabulary_word_key", table_name="student_vocabulary")
    op.drop_index("ix_student_vocabulary_user_id", table_name="student_vocabulary")
    op.drop_table("student_vocabulary")
