"""Page-aware, idempotent ingestion for authenticated library PDFs.

The service records extraction facts beside the stored PDF and indexes only
text that was actually extracted. It never manufactures text for scanned pages
and keeps private-document ownership in the RAG metadata.
"""

from __future__ import annotations

from datetime import datetime, timezone
from io import BytesIO
import hashlib
import json
from pathlib import Path
import re
from typing import Any

from pypdf import PdfReader

from app.ai.rag_service import get_rag_service
from app.services.library_storage import storage_root


INGESTION_VERSION = "pdf-page-rag-v1"


def _manifest_path(storage_key: str) -> Path:
    key_hash = hashlib.sha256(storage_key.encode("utf-8")).hexdigest()[:32]
    directory = storage_root() / "ingestion"
    directory.mkdir(parents=True, exist_ok=True)
    return directory / f"{key_hash}.json"


def _chapter_title(text: str, current: str) -> str:
    for line in text.splitlines():
        candidate = " ".join(line.split()).strip()
        if 3 <= len(candidate) <= 140 and len(candidate.split()) <= 18 and not candidate.endswith((".", ":", ";", ",")):
            if re.match(r"^(chapter|unit|section|part|contents|appendix)\b", candidate, re.IGNORECASE):
                return candidate
    return current


def _extract_pages(data: bytes) -> tuple[int, list[dict[str, object]], list[int]]:
    reader = PdfReader(BytesIO(data), strict=False)
    pages: list[dict[str, object]] = []
    failed_pages: list[int] = []
    section = "Unsectioned"
    for page_number, page in enumerate(reader.pages, start=1):
        try:
            content = (page.extract_text() or "").replace("\x00", " ").strip()
            if not content:
                failed_pages.append(page_number)
                continue
            section = _chapter_title(content, section)
            pages.append({"page_number": page_number, "content": content, "section_title": section})
        except Exception:
            failed_pages.append(page_number)
    return len(reader.pages), pages, failed_pages


def read_ingestion_manifest(storage_key: str) -> dict[str, Any] | None:
    path = _manifest_path(storage_key)
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (FileNotFoundError, OSError, json.JSONDecodeError):
        return None


def ingest_pdf(storage_key: str, data: bytes, metadata: dict[str, object]) -> dict[str, Any]:
    checksum = hashlib.sha256(data).hexdigest()
    existing = read_ingestion_manifest(storage_key)
    if existing and existing.get("content_sha256") == checksum and existing.get("ingestion_version") == INGESTION_VERSION:
        return existing

    started_at = datetime.now(timezone.utc).isoformat()
    try:
        page_count, pages, failed_pages = _extract_pages(data)
        chunks_indexed = 0
        if pages:
            chunks_indexed = get_rag_service().index_document(
                document_id=f"library-pdf:{hashlib.sha256(storage_key.encode('utf-8')).hexdigest()[:32]}",
                content="\n\n".join(str(page["content"]) for page in pages),
                pages=pages,
                metadata={
                    "source": "library_pdf",
                    "title": metadata.get("title", "Library PDF"),
                    "author": metadata.get("author", "Unknown author"),
                    "license": metadata.get("license", "Unspecified; verify before sharing"),
                    "category": metadata.get("category", "Library"),
                    "visibility": "shared" if metadata.get("is_shared") else "private",
                    "owner_user_id": metadata.get("owner_user_id"),
                    "document_version": INGESTION_VERSION,
                },
            )
        manifest: dict[str, Any] = {
            "status": "indexed" if chunks_indexed or not pages else "extracted_no_text",
            "ingestion_version": INGESTION_VERSION,
            "content_sha256": checksum,
            "storage_key": storage_key,
            "title": metadata.get("title"),
            "author": metadata.get("author"),
            "license": metadata.get("license"),
            "page_count": page_count,
            "extracted_pages": len(pages),
            "failed_extraction_pages": failed_pages,
            "indexed_chunks": chunks_indexed,
            "started_at": started_at,
            "completed_at": datetime.now(timezone.utc).isoformat(),
        }
    except Exception as exc:
        manifest = {
            "status": "failed",
            "ingestion_version": INGESTION_VERSION,
            "content_sha256": checksum,
            "storage_key": storage_key,
            "title": metadata.get("title"),
            "author": metadata.get("author"),
            "license": metadata.get("license"),
            "page_count": None,
            "extracted_pages": 0,
            "failed_extraction_pages": [],
            "indexed_chunks": 0,
            "error": str(exc),
            "started_at": started_at,
            "completed_at": datetime.now(timezone.utc).isoformat(),
        }
    _manifest_path(storage_key).write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    return manifest
