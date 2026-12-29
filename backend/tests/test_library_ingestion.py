"""Regression tests for page-aware, idempotent library PDF ingestion."""

from app.services import library_ingestion
from app.services.library_storage import build_original_pdf


class _FakeRag:
    def __init__(self) -> None:
        self.calls: list[dict[str, object]] = []

    def index_document(self, **kwargs: object) -> int:
        self.calls.append(kwargs)
        return 2


def test_ingest_pdf_records_page_stats_provenance_and_is_idempotent(tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(library_ingestion, "storage_root", lambda: tmp_path)
    rag = _FakeRag()
    monkeypatch.setattr(library_ingestion, "get_rag_service", lambda: rag)
    data = build_original_pdf(["Chapter 1\nA clear paragraph has one main idea.", "Chapter 2\nEvidence supports a claim."])
    metadata = {"title": "Authorized study PDF", "author": "Open learning author", "license": "CC BY", "category": "IELTS", "is_shared": True}

    first = library_ingestion.ingest_pdf("shared/authorized.pdf", data, metadata)
    second = library_ingestion.ingest_pdf("shared/authorized.pdf", data, metadata)

    assert first["status"] == "indexed"
    assert first["page_count"] == 2
    assert first["extracted_pages"] == 2
    assert first["failed_extraction_pages"] == []
    assert first["indexed_chunks"] == 2
    assert first["content_sha256"]
    assert first["ingestion_version"] == library_ingestion.INGESTION_VERSION
    assert len(rag.calls) == 1
    assert rag.calls[0]["document_id"].startswith("library-pdf:")
    assert rag.calls[0]["metadata"]["visibility"] == "shared"  # type: ignore[index]
    assert second == first


def test_ingest_pdf_reports_pages_without_text_without_fabricating_content(tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(library_ingestion, "storage_root", lambda: tmp_path)
    rag = _FakeRag()
    monkeypatch.setattr(library_ingestion, "get_rag_service", lambda: rag)

    monkeypatch.setattr(library_ingestion, "_extract_pages", lambda _data: (3, [{"page_number": 1, "content": "real text", "section_title": "Chapter 1"}], [2, 3]))
    result = library_ingestion.ingest_pdf("private/student.pdf", b"pdf-bytes", {"title": "Student PDF", "is_shared": False, "owner_user_id": 42})

    assert result["status"] == "indexed"
    assert result["page_count"] == 3
    assert result["extracted_pages"] == 1
    assert result["failed_extraction_pages"] == [2, 3]
    assert len(rag.calls) == 1
