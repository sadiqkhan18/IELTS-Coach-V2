"""FastAPI application entry point for IELTS-Coach."""

from contextlib import asynccontextmanager
from time import perf_counter

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.ai.groq_service import close_groq_async_clients, close_groq_clients
from app.services.alignment_jobs import alignment_jobs
from app.database.session import init_db
from app.routers.auth import router as auth_router
from app.routers.adaptive import router as adaptive_router
from app.routers.ai import router as ai_router
from app.routers.dashboard import router as dashboard_router
from app.routers.diagnostic import router as diagnostic_router
from app.routers.health import router as health_router
from app.routers.grammar import router as grammar_router
from app.routers.knowledge import router as knowledge_router
from app.routers.library import router as library_router
from app.routers.mistakes import router as mistakes_router
from app.routers.modules import router as modules_router
from app.routers.ml import router as ml_router
from app.routers.research_integration import router as research_integration_router
from app.routers.practice import router as practice_router
from app.routers.pronunciation import router as pronunciation_router
from app.routers.phoneme_academy import router as phoneme_academy_router
from app.routers.reading import router as reading_router
from app.routers.speech import router as speech_router
from app.routers.speaking import router as speaking_examiner_router
from app.routers.tracking import router as tracking_router
from app.routers.tutor import router as tutor_router
from app.routers.users import router as users_router
from app.routers.vocabulary import router as vocabulary_router
from app.routers.writing import router as writing_router


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Create missing Phase 2 tables when the development server starts."""

    init_db()
    try:
        yield
    finally:
        alignment_jobs.shutdown()
        close_groq_clients()
        await close_groq_async_clients()

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version=settings.api_version,
    description="Foundation API for the IELTS-Coach learning platform.",
    lifespan=lifespan,
)


@app.middleware("http")
async def add_request_timing(request, call_next):
    """Expose measured server time without changing response payload contracts."""

    started = perf_counter()
    response = await call_next(request)
    duration_ms = (perf_counter() - started) * 1000
    route_timing = response.headers.get("Server-Timing")
    response.headers["Server-Timing"] = f"{route_timing}, app;dur={duration_ms:.2f}" if route_timing else f"app;dur={duration_ms:.2f}"
    response.headers["X-Request-Duration-Ms"] = f"{duration_ms:.2f}"
    return response

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(grammar_router)
app.include_router(auth_router, prefix="/auth")
app.include_router(adaptive_router, prefix="/adaptive")
app.include_router(ai_router)
app.include_router(users_router, prefix="/users")
app.include_router(writing_router)
app.include_router(practice_router, prefix="/practice")
app.include_router(pronunciation_router)
app.include_router(phoneme_academy_router)
app.include_router(reading_router)
app.include_router(dashboard_router, prefix="/dashboard")
app.include_router(diagnostic_router)
app.include_router(knowledge_router, prefix="/knowledge")
app.include_router(modules_router, prefix="/modules")
app.include_router(ml_router)
app.include_router(research_integration_router)
app.include_router(speech_router, prefix="/speech")
app.include_router(speaking_examiner_router)
app.include_router(tracking_router)
app.include_router(tutor_router)
app.include_router(vocabulary_router)
app.include_router(library_router)
app.include_router(mistakes_router)
