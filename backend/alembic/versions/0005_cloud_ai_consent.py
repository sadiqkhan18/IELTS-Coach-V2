"""Add explicit per-user consent for external AI processing."""

from alembic import op
import sqlalchemy as sa


revision = "0005_cloud_ai_consent"
down_revision = "0004_ai_tutor"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("student_preferences", sa.Column("cloud_ai_consent", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("student_preferences", sa.Column("cloud_ai_consent_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column("student_preferences", "cloud_ai_consent_at")
    op.drop_column("student_preferences", "cloud_ai_consent")
