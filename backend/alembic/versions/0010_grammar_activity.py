"""Add authenticated Grammar Practice sessions."""

from alembic import op
import sqlalchemy as sa

revision = "0010_grammar_activity"
down_revision = "0009_digital_library"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "grammar_practice_sessions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("topic", sa.String(length=100), nullable=False),
        sa.Column("difficulty", sa.String(length=20), nullable=False),
        sa.Column("question_ids", sa.JSON(), nullable=False),
        sa.Column("answers", sa.JSON(), nullable=True),
        sa.Column("results", sa.JSON(), nullable=True),
        sa.Column("total_questions", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("correct_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("score_percent", sa.Float(), nullable=True),
        sa.Column("duration_seconds", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="started"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_grammar_practice_sessions_user_id", "grammar_practice_sessions", ["user_id"])
    op.create_index("ix_grammar_practice_sessions_topic", "grammar_practice_sessions", ["topic"])
    op.create_index("ix_grammar_practice_sessions_difficulty", "grammar_practice_sessions", ["difficulty"])
    op.create_index("ix_grammar_practice_sessions_status", "grammar_practice_sessions", ["status"])
    op.create_index("ix_grammar_practice_sessions_created_at", "grammar_practice_sessions", ["created_at"])


def downgrade() -> None:
    for name in ("ix_grammar_practice_sessions_created_at", "ix_grammar_practice_sessions_status", "ix_grammar_practice_sessions_difficulty", "ix_grammar_practice_sessions_topic", "ix_grammar_practice_sessions_user_id"):
        op.drop_index(name, table_name="grammar_practice_sessions")
    op.drop_table("grammar_practice_sessions")
