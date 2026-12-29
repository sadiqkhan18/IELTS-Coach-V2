"""Protected knowledge-base indexing and retrieval endpoints."""

from fastapi import APIRouter, Depends, Query

from app.ai.rag_service import get_rag_service
from app.models.user import User
from app.schemas.knowledge import KnowledgeDocumentCreate, KnowledgeExerciseDetail, KnowledgeExerciseRead, KnowledgeSearchResult, KnowledgeStats
from app.services.book_exercise_service import get_exercise, list_exercises
from app.services.security import get_current_user

router = APIRouter(tags=["knowledge"])


@router.post("/documents", response_model=dict[str, int])
def index_document(
    payload: KnowledgeDocumentCreate,
    current_user: User = Depends(get_current_user),
) -> dict[str, int]:
    # User-submitted material is private by default.  Shared book indexing is
    # performed by the controlled catalogue command, never by a student API
    # request, so one learner cannot make their material visible to another.
    chunks = get_rag_service().index_document(
        document_id=payload.document_id,
        content=payload.content,
        metadata={
            "title": payload.title,
            "visibility": "private",
            "owner_user_id": current_user.id,
            "source": "user-submitted knowledge",
        },
    )
    return {"chunks_indexed": chunks}


@router.get("/search", response_model=list[KnowledgeSearchResult])
def search_knowledge(
    query: str = Query(min_length=2, max_length=1_000),
    limit: int = Query(default=4, ge=1, le=10),
    book_slug: str | None = Query(default=None, max_length=180),
    skill: str | None = Query(default=None, max_length=30),
    exam_type: str | None = Query(default=None, max_length=30),
    difficulty: str | None = Query(default=None, max_length=40),
    current_user: User = Depends(get_current_user),
) -> list[KnowledgeSearchResult]:
    filters = {key: value for key, value in {"book_slug": book_slug, "skill": skill, "exam_type": exam_type, "difficulty": difficulty}.items() if value}
    return [KnowledgeSearchResult.model_validate(item) for item in get_rag_service().search(query, limit, filters=filters, allowed_owner_id=current_user.id)]


@router.get("/stats", response_model=KnowledgeStats)
def knowledge_stats(_: User = Depends(get_current_user)) -> KnowledgeStats:
    return KnowledgeStats.model_validate(get_rag_service().stats())


@router.get("/exercises", response_model=list[KnowledgeExerciseRead])
def knowledge_exercises(
    skill: str | None = Query(default=None, max_length=30),
    book_slug: str | None = Query(default=None, max_length=180),
    difficulty: str | None = Query(default=None, max_length=40),
    limit: int = Query(default=40, ge=1, le=100),
    _: User = Depends(get_current_user),
) -> list[KnowledgeExerciseRead]:
    return [KnowledgeExerciseRead.model_validate(item) for item in list_exercises(skill=skill, book_slug=book_slug, difficulty=difficulty, limit=limit)]


@router.get("/exercises/{exercise_id}", response_model=KnowledgeExerciseDetail)
def knowledge_exercise(exercise_id: str, _: User = Depends(get_current_user)) -> KnowledgeExerciseDetail:
    exercise = get_exercise(exercise_id)
    if exercise is None:
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="Exercise not found")
    return KnowledgeExerciseDetail.model_validate(exercise)
