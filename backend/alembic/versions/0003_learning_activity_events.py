"""Add structured learning activity events for analytics and ML features."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0003_learning_events"
down_revision: Union[str, Sequence[str], None] = "0002_student_diagnostic"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "learning_activity_events",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("event_type", sa.String(length=40), nullable=False),
        sa.Column("skill", sa.String(length=20), nullable=True),
        sa.Column("activity_id", sa.String(length=80), nullable=True),
        sa.Column("practice_session_id", sa.Integer(), nullable=True),
        sa.Column("duration_seconds", sa.Integer(), nullable=False),
        sa.Column("score", sa.Float(), nullable=True),
        sa.Column("event_metadata", sa.JSON(), nullable=True),
        sa.Column("occurred_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["practice_session_id"], ["practice_sessions.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_learning_activity_events_user_id", "learning_activity_events", ["user_id"], unique=False)
    op.create_index("ix_learning_activity_events_event_type", "learning_activity_events", ["event_type"], unique=False)
    op.create_index("ix_learning_activity_events_skill", "learning_activity_events", ["skill"], unique=False)
    op.create_index("ix_learning_activity_events_practice_session_id", "learning_activity_events", ["practice_session_id"], unique=False)
    op.create_index("ix_learning_activity_events_occurred_at", "learning_activity_events", ["occurred_at"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_learning_activity_events_occurred_at", table_name="learning_activity_events")
    op.drop_index("ix_learning_activity_events_practice_session_id", table_name="learning_activity_events")
    op.drop_index("ix_learning_activity_events_skill", table_name="learning_activity_events")
    op.drop_index("ix_learning_activity_events_event_type", table_name="learning_activity_events")
    op.drop_index("ix_learning_activity_events_user_id", table_name="learning_activity_events")
    op.drop_table("learning_activity_events")
