"""Unit tests for deterministic Phase 5 RAG primitives."""

from app.ai.rag_service import chunk_text, hash_embedding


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
