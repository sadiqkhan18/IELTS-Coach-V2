"""Protected knowledge-base indexing and retrieval endpoints."""

from fastapi import APIRouter, Depends, Query

from app.ai.rag_service import get_rag_service
from app.models.user import User
from app.schemas.knowledge import KnowledgeDocumentCreate, KnowledgeSearchResult, KnowledgeStats
from app.services.security import get_current_user

router = APIRouter(tags=["knowledge"])


@router.post("/documents", response_model=dict[str, int])
def index_document(
    payload: KnowledgeDocumentCreate,
    _: User = Depends(get_current_user),
) -> dict[str, int]:
    chunks = get_rag_service().index_document(
        document_id=payload.document_id,
        content=payload.content,
        metadata={"title": payload.title} if payload.title else {},
    )
    return {"chunks_indexed": chunks}


@router.get("/search", response_model=list[KnowledgeSearchResult])
def search_knowledge(
    query: str = Query(min_length=2, max_length=1_000),
    limit: int = Query(default=4, ge=1, le=10),
    _: User = Depends(get_current_user),
) -> list[KnowledgeSearchResult]:
    return [KnowledgeSearchResult.model_validate(item) for item in get_rag_service().search(query, limit)]


@router.get("/stats", response_model=KnowledgeStats)
def knowledge_stats(_: User = Depends(get_current_user)) -> KnowledgeStats:
    return KnowledgeStats.model_validate(get_rag_service().stats())
