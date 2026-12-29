"""Knowledge-base and retrieval schemas."""

from pydantic import BaseModel, Field


class KnowledgeDocumentCreate(BaseModel):
    document_id: str = Field(min_length=1, max_length=120)
    content: str = Field(min_length=1, max_length=100_000)
    title: str | None = Field(default=None, max_length=200)


class KnowledgeSearchResult(BaseModel):
    content: str
    metadata: dict[str, str | int | float | bool | None]
    distance: float | None
    lexical_score: float | None = None
    relevance_score: float | None = None


class KnowledgeStats(BaseModel):
    collection: str
    chunks: int
    documents: int = 0
    embedding_model: str = ""
    retrieval_mode: str = ""


class KnowledgeExerciseRead(BaseModel):
    id: str
    book_slug: str
    book_title: str
    chapter_index: int
    chapter_title: str
    skill: str
    category: str
    difficulty: str
    prompt: str
    source: dict[str, str]


class KnowledgeExerciseDetail(KnowledgeExerciseRead):
    answer: str
