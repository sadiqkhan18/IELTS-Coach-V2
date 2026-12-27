"""ChromaDB-backed retrieval service for the IELTS knowledge base."""

from __future__ import annotations

import hashlib
import re
from pathlib import Path
from typing import Any

import chromadb

from app.config import get_settings


def hash_embedding(text: str, dimension: int | None = None) -> list[float]:
    """Create a deterministic local embedding without downloading a model."""

    size = dimension or get_settings().rag_embedding_dimension
    vector = [0.0] * size
    tokens = re.findall(r"\b[\w'-]+\b", text.lower())
    for token in tokens:
        digest = hashlib.sha256(token.encode("utf-8")).digest()
        index = int.from_bytes(digest[:4], "big") % size
        vector[index] += 1.0
    magnitude = sum(value * value for value in vector) ** 0.5
    return [value / magnitude for value in vector] if magnitude else vector


def chunk_text(text: str, max_words: int = 180, overlap: int = 30) -> list[str]:
    """Split a document into overlapping word chunks for retrieval."""

    words = text.split()
    if not words:
        return []
    chunks: list[str] = []
    start = 0
    step = max(1, max_words - overlap)
    while start < len(words):
        chunks.append(" ".join(words[start : start + max_words]))
        start += step
    return chunks


class RAGService:
    """Index and search IELTS knowledge using ChromaDB."""

    def __init__(self) -> None:
        settings = get_settings()
        persist_path = Path(settings.chroma_persist_directory)
        if not persist_path.is_absolute():
            persist_path = Path(__file__).resolve().parents[3] / persist_path
        self.client = chromadb.PersistentClient(path=str(persist_path))
        self.collection = self.client.get_or_create_collection(
            name=settings.rag_collection_name,
            metadata={"hnsw:space": "cosine"},
        )
        self.dimension = settings.rag_embedding_dimension

    def index_document(self, document_id: str, content: str, metadata: dict[str, str] | None = None) -> int:
        chunks = chunk_text(content)
        if not chunks:
            return 0
        existing = self.collection.get(where={"document_id": document_id})
        if existing.get("ids"):
            self.collection.delete(ids=existing["ids"])
        base_metadata = {"document_id": document_id, **(metadata or {})}
        ids = [f"{document_id}-{index}" for index in range(len(chunks))]
        metadatas = [{**base_metadata, "chunk_index": str(index)} for index in range(len(chunks))]
        self.collection.add(
            ids=ids,
            documents=chunks,
            embeddings=[hash_embedding(chunk, self.dimension) for chunk in chunks],
            metadatas=metadatas,
        )
        return len(chunks)

    def index_directory(self, directory: Path) -> int:
        total_chunks = 0
        for path in sorted(directory.rglob("*.md")):
            total_chunks += self.index_document(
                document_id=path.stem,
                content=path.read_text(encoding="utf-8"),
                metadata={"source": str(path.relative_to(directory))},
            )
        return total_chunks

    def search(self, query: str, limit: int = 4) -> list[dict[str, Any]]:
        if self.collection.count() == 0:
            return []
        result = self.collection.query(
            query_embeddings=[hash_embedding(query, self.dimension)],
            n_results=max(1, min(limit, 10)),
            include=["documents", "metadatas", "distances"],
        )
        documents = result.get("documents", [[]])[0]
        metadatas = result.get("metadatas", [[]])[0]
        distances = result.get("distances", [[]])[0]
        return [
            {"content": document, "metadata": metadata or {}, "distance": distance}
            for document, metadata, distance in zip(documents, metadatas, distances)
        ]

    def build_context(self, query: str, limit: int = 4) -> tuple[str, list[dict[str, Any]]]:
        """Return bounded prompt context and source provenance for a query."""

        matches = self.search(query, limit=limit)
        if not matches:
            return "", []
        context = "\n\nRelevant IELTS coaching notes (use only as guidance):\n" + "\n".join(
            f"- Source: {match['metadata'].get('source', match['metadata'].get('document_id', 'knowledge-base'))}\n"
            f"  {match['content']}"
            for match in matches
        )
        sources = [
            {
                "document_id": match["metadata"].get("document_id", "unknown"),
                "source": match["metadata"].get("source", "unknown"),
                "chunk_index": match["metadata"].get("chunk_index", "0"),
                "distance": match.get("distance"),
            }
            for match in matches
        ]
        return context, sources

    def stats(self) -> dict[str, int | str]:
        settings = get_settings()
        return {"collection": settings.rag_collection_name, "chunks": self.collection.count()}


_service: RAGService | None = None


def get_rag_service() -> RAGService:
    global _service
    if _service is None:
        _service = RAGService()
    return _service

