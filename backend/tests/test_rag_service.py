"""Unit tests for deterministic Phase 5 RAG primitives."""

from app.ai.rag_service import chunk_pages, chunk_text, content_hash, hash_embedding


def test_hash_embedding_is_deterministic_and_normalized() -> None:
    first = hash_embedding("IELTS writing grammar", dimension=32)
    second = hash_embedding("IELTS writing grammar", dimension=32)

    assert first == second
    assert len(first) == 32
    assert max(first) > 0


def test_chunk_text_creates_overlapping_chunks() -> None:
    content = " ".join(f"word-{index}" for index in range(20))
    chunks = chunk_text(content, max_words=10, overlap=2)

    assert len(chunks) == 3
    assert chunks[0].split()[-2:] == chunks[1].split()[:2]


def test_chunk_pages_keeps_page_and_section_provenance() -> None:
    chunks = chunk_pages([{"page_number": 4, "section_title": "Evidence", "content": "one two three four"}], max_words=3, overlap=1)

    assert len(chunks) == 2
    assert chunks[0]["page_number"] == 4
    assert chunks[0]["section_title"] == "Evidence"
    assert chunks[1]["content"] == "three four"


def test_content_hash_normalises_line_endings() -> None:
    assert content_hash("A\r\nB") == content_hash(" A\nB ")


class _MemoryCollection:
    def __init__(self) -> None:
        self.items: dict[str, dict[str, object]] = {}

    def count(self) -> int:
        return len(self.items)

    def get(self, where=None, include=None):
        values = list(self.items.values())
        if where:
            values = [item for item in values if all(item["metadata"].get(key) == value for key, value in where.items())]
        return {
            "ids": [str(item["id"]) for item in values],
            "documents": [str(item["document"]) for item in values],
            "metadatas": [item["metadata"] for item in values],
        }

    def delete(self, ids):
        for item_id in ids:
            self.items.pop(item_id, None)

    def add(self, ids, documents, embeddings, metadatas):
        for item_id, document, metadata in zip(ids, documents, metadatas):
            self.items[item_id] = {"id": item_id, "document": document, "metadata": metadata, "embedding": embeddings[0]}

    def query(self, query_embeddings, n_results, include):
        values = list(self.items.values())[:n_results]
        return {
            "documents": [[item["document"] for item in values]],
            "metadatas": [[item["metadata"] for item in values]],
            "distances": [[0.1 for _ in values]],
        }


def test_index_document_is_idempotent_and_search_can_filter(monkeypatch) -> None:
    from app.ai.rag_service import RAGService

    service = RAGService.__new__(RAGService)
    service.collection = _MemoryCollection()
    service.dimension = 16
    pages = [{"page_number": 2, "section_title": "Agreement", "content": "Subject verb agreement matters."}]

    first = service.index_document("grammar", "Subject verb agreement matters.", metadata={"book_slug": "grammar-book", "visibility": "shared"}, pages=pages)
    second = service.index_document("grammar", "Subject verb agreement matters.", metadata={"book_slug": "grammar-book", "visibility": "shared"}, pages=pages)

    assert first == second == 1
    assert len(service.collection.items) == 1
    assert service.search("subject agreement", filters={"book_slug": "grammar-book"})[0]["metadata"]["page_number"] == 2
    assert service.search("subject agreement", filters={"book_slug": "other"}) == []


def test_build_context_returns_source_provenance(monkeypatch) -> None:
    from app.ai.rag_service import RAGService

    service = RAGService.__new__(RAGService)
    monkeypatch.setattr(
        service,
        "search",
        lambda _query, limit=4: [{
            "content": "Use a clear topic sentence.",
            "metadata": {"document_id": "writing", "source": "writing.md", "chunk_index": "0"},
            "distance": 0.12,
        }],
    )

    context, sources = service.build_context("topic sentence")

    assert "writing.md" in context
    assert sources[0]["document_id"] == "writing"
    assert sources[0]["distance"] == 0.12
