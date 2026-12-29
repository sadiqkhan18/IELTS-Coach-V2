"""Index the controlled Digital Library catalogue into the shared RAG store.

The command is intentionally local and deterministic.  It indexes the 23
project-owned book definitions and, when pypdf is installed, reads the
corresponding generated PDFs so page citations match the file a learner opens.
It never scans private uploads or research model archives.
"""

from __future__ import annotations

import argparse
from pathlib import Path
import sys
from typing import Any


REPOSITORY_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPOSITORY_ROOT / "backend"))

from app.ai.rag_service import RAGService  # noqa: E402
from app.config import get_settings  # noqa: E402
from app.services.library_content import ALL_BOOKS  # noqa: E402
from app.services.library_pdf_generator import _legacy_pages  # noqa: E402


def _skill_for_category(category: str) -> str:
    value = category.lower()
    if "speaking" in value or "conversation" in value:
        return "speaking"
    if "listening" in value:
        return "listening"
    if "writing" in value or "grammar" in value:
        return "writing"
    if "vocabulary" in value:
        return "vocabulary"
    return "reading"


def _exam_type(category: str, slug: str) -> str:
    value = f"{category} {slug}".lower()
    has_academic = "academic" in value
    has_general = "general" in value
    if has_academic and not has_general:
        return "academic"
    if has_general and not has_academic:
        return "general_training"
    return "all"


def _definition_pages(book: dict[str, Any]) -> list[dict[str, object]]:
    return [
        {
            "page_number": index,
            "section_title": "Cover" if index == 1 else "Table of contents" if index == 2 else book["chapters"][index - 3]["title"] if index - 3 < len(book["chapters"]) else "Book content",
            "content": page,
        }
        for index, page in enumerate(_legacy_pages(book), 1)
    ]


def _pdf_pages(path: Path) -> list[dict[str, object]] | None:
    try:
        from pypdf import PdfReader
    except ImportError:
        return None
    if not path.is_file():
        return None
    reader = PdfReader(str(path))
    pages: list[dict[str, object]] = []
    for index, page in enumerate(reader.pages, 1):
        text = (page.extract_text() or "").strip()
        if text:
            pages.append({"page_number": index, "section_title": "PDF page", "content": text})
    return pages or None


def ingest(pdf_directory: Path, force: bool = False) -> tuple[int, int]:
    service = RAGService()
    total_chunks = 0
    failures = 0
    for book in ALL_BOOKS:
        pdf_path = pdf_directory / f"{book['slug']}.pdf"
        pages = _pdf_pages(pdf_path)
        source = f"shared/{book['slug']}.pdf"
        if pages is None:
            pages = _definition_pages(book)
            source = f"catalogue:{book['slug']}"
        content = "\n\n".join(str(page["content"]) for page in pages)
        metadata = {
            "title": book["title"],
            "source": source,
            "book_slug": book["slug"],
            "category": book["category"],
            "skill": _skill_for_category(str(book["category"])),
            "exam_type": _exam_type(str(book["category"]), str(book["slug"])),
            "difficulty": book["difficulty"],
            "content_type": "original_learning_workbook",
            "visibility": "shared",
            "license_status": "original_project_owned",
            "ownership_scope": "IELTS-Coach project",
        }
        try:
            total_chunks += service.index_document(str(book["slug"]), content, metadata=metadata, pages=pages, force=force)
        except Exception as exc:  # pragma: no cover - command-line failure reporting
            failures += 1
            print(f"FAILED {book['slug']}: {exc}", file=sys.stderr)
    print(f"books={len(ALL_BOOKS)} chunks={total_chunks} failures={failures} stats={service.stats()}")
    return total_chunks, failures


def main() -> int:
    parser = argparse.ArgumentParser(description="Index project-owned Digital Library material for cited RAG retrieval.")
    parser.add_argument("--pdf-dir", type=Path, default=None, help="Generated shared PDF directory; defaults to the configured shared library directory.")
    parser.add_argument("--reindex", action="store_true", help="Replace existing catalogue chunks even when the content hash is unchanged.")
    args = parser.parse_args()
    configured = Path(get_settings().library_storage_directory)
    storage_root = configured if configured.is_absolute() else REPOSITORY_ROOT / configured
    pdf_directory = args.pdf_dir or storage_root / "shared"
    _, failures = ingest(pdf_directory.resolve(), force=args.reindex)
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
