"""Add structured Tutor response and correction fields."""

from alembic import op
import sqlalchemy as sa


revision = "0007_tutor_agent_fields"
down_revision = "0006_cloud_ai_usage"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("tutor_messages", sa.Column("corrections", sa.JSON(), nullable=True))
    op.add_column("tutor_messages", sa.Column("mode", sa.String(length=40), nullable=False, server_default="free_conversation"))
    op.add_column("tutor_messages", sa.Column("provider", sa.String(length=120), nullable=False, server_default="rule_based"))
    op.add_column("tutor_messages", sa.Column("uncertainty", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("tutor_messages", "uncertainty")
    op.drop_column("tutor_messages", "provider")
    op.drop_column("tutor_messages", "mode")
    op.drop_column("tutor_messages", "corrections")
