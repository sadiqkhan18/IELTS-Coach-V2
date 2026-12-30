"""Database engine and request-scoped session helpers."""

from collections.abc import Generator

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import Session, sessionmaker

from app.config import get_settings
from app.database.base import Base
from app.models import practice_session, user  # noqa: F401 - register existing models

settings = get_settings()
settings.validate_production()
if not settings.database_url.strip():
    raise RuntimeError(
        "DATABASE_URL is required. Configure backend/.env with a PostgreSQL URL before starting IELTS-Coach."
    )
if settings.database_url.startswith("sqlite") and settings.app_env != "test":
    raise RuntimeError("SQLite is only permitted for isolated tests; configure PostgreSQL in backend/.env.")

connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
engine_options = {
    "connect_args": connect_args,
    "pool_pre_ping": True,
    "pool_recycle": settings.database_pool_recycle_seconds,
}
if not settings.database_url.startswith("sqlite"):
    engine_options.update(
        {
            "pool_size": settings.database_pool_size,
            "max_overflow": settings.database_max_overflow,
            "pool_timeout": settings.database_pool_timeout_seconds,
        }
    )
engine = create_engine(settings.database_url, **engine_options)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


def init_db() -> None:
    """Create only the legacy baseline tables without applying new migrations."""

    # New tables must be introduced through an explicit Alembic review/command.
    # Keeping this list explicit prevents startup from silently changing schema.
    Base.metadata.create_all(bind=engine, tables=[user.User.__table__, practice_session.PracticeSession.__table__])
    # Phase 4 adds nullable columns so existing Phase 2/3 databases keep working.
    existing_columns = {column["name"] for column in inspect(engine).get_columns("practice_sessions")}
    with engine.begin() as connection:
        if "response_text" not in existing_columns:
            connection.execute(text("ALTER TABLE practice_sessions ADD COLUMN response_text TEXT"))
        if "feedback" not in existing_columns:
            connection.execute(text("ALTER TABLE practice_sessions ADD COLUMN feedback JSON"))


def get_db() -> Generator[Session, None, None]:
    """Yield one SQLAlchemy session per request."""

    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
