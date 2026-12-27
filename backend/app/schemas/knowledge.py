"""Knowledge-base and retrieval schemas."""

from pydantic import BaseModel, Field


class KnowledgeDocumentCreate(BaseModel):
    document_id: str = Field(min_length=1, max_length=120)
    content: str = Field(min_length=1, max_length=100_000)
    title: str | None = Field(default=None, max_length=200)


class KnowledgeSearchResult(BaseModel):
    content: str
    metadata: dict[str, str | int]
    distance: float | None


class KnowledgeStats(BaseModel):
    collection: str
    chunks: int
