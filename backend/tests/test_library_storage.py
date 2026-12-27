from pathlib import Path

from app.services import library_storage
from app.services.library_storage import STARTER_BOOKS, build_book_pdf, build_original_pdf, validate_pdf


def test_original_starter_collection_contains_actual_valid_pdf_bytes() -> None:
    assert len(STARTER_BOOKS) >= 18
    for book in STARTER_BOOKS:
        data = build_original_pdf(list(book["pages"]))
        assert data.startswith(b"%PDF-")
        assert data.endswith(b"%%EOF\n")
        assert validate_pdf(data, 1_000_000) == len(book["pages"])


def test_pdf_validation_rejects_non_pdf_and_encrypted_content() -> None:
    for data in (b"not a pdf", b"%PDF-1.4\n/Encrypt 4 0 R\n%%EOF"):
        try:
            validate_pdf(data, 1_000_000)
        except ValueError:
            pass
        else:
            raise AssertionError("invalid PDF was accepted")


def test_existing_shared_pdf_is_repaired_when_page_count_is_wrong(tmp_path, monkeypatch) -> None:
    target = tmp_path / "booklet.pdf"
    target.write_bytes(build_original_pdf(["stale page"]))
    monkeypatch.setattr(library_storage, "_safe_path", lambda storage_key: target)

    storage_key, file_size = library_storage.ensure_starter_pdf(STARTER_BOOKS[0])

    assert storage_key == "shared/clear-academic-paragraphs.pdf"
    assert file_size == target.stat().st_size
    assert validate_pdf(target.read_bytes(), 1_000_000) == len(STARTER_BOOKS[0]["pages"])


def test_rebuilt_booklets_have_real_covers_toc_and_content_pages() -> None:
    for book in STARTER_BOOKS:
        data = build_book_pdf(book)
        assert validate_pdf(data, 25_000_000) >= 10
        assert len(book["chapters"]) >= 8
        assert sum(len(str(value).split()) for chapter in book["chapters"] for value in chapter.values()) >= 600
