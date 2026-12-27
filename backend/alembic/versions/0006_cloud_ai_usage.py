"""Add daily accounting for consented external AI workflows."""

from alembic import op
import sqlalchemy as sa


revision = "0006_cloud_ai_usage"
down_revision = "0005_cloud_ai_consent"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "cloud_ai_usage",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("usage_date", sa.Date(), nullable=False),
        sa.Column("request_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("audio_seconds", sa.Float(), nullable=False, server_default="0"),
        sa.Column("input_tokens", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("output_tokens", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("last_request_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("user_id", "usage_date", name="uq_cloud_ai_usage_user_date"),
    )
    op.create_index("ix_cloud_ai_usage_user_id", "cloud_ai_usage", ["user_id"])
    op.create_index("ix_cloud_ai_usage_usage_date", "cloud_ai_usage", ["usage_date"])


def downgrade() -> None:
    op.drop_index("ix_cloud_ai_usage_usage_date", table_name="cloud_ai_usage")
    op.drop_index("ix_cloud_ai_usage_user_id", table_name="cloud_ai_usage")
    op.drop_table("cloud_ai_usage")
