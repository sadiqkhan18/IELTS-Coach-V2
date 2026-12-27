"""Add student preferences and diagnostic assessment tables."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0002_student_diagnostic"
down_revision: Union[str, Sequence[str], None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "student_preferences",
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("current_level", sa.String(length=30), nullable=True),
        sa.Column("english_variant", sa.String(length=20), nullable=False),
        sa.Column("preferred_study_minutes", sa.Integer(), nullable=False),
        sa.Column("timezone", sa.String(length=80), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id"),
    )
    op.create_table(
        "diagnostic_assessments",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("overall_band", sa.Float(), nullable=True),
        sa.Column("results", sa.JSON(), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_diagnostic_assessments_user_id", "diagnostic_assessments", ["user_id"], unique=False)
    op.create_index("ix_diagnostic_assessments_completed_at", "diagnostic_assessments", ["completed_at"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_diagnostic_assessments_completed_at", table_name="diagnostic_assessments")
    op.drop_index("ix_diagnostic_assessments_user_id", table_name="diagnostic_assessments")
    op.drop_table("diagnostic_assessments")
    op.drop_table("student_preferences")
