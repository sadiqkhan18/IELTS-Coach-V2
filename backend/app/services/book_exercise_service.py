"""Structured exercises derived from the project-owned learning booklets.

The exercise bank is intentionally generated from the same source definitions
as the Digital Library.  This keeps a practice prompt linked to its book and
chapter without copying commercial test material or exposing answer keys in a
normal catalogue response.
"""

from __future__ import annotations

from typing import Any

from app.services.library_content import ALL_BOOKS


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


def _exercise(book: dict[str, Any], chapter: dict[str, Any], chapter_index: int) -> dict[str, Any]:
    return {
        "id": f"{book['slug']}:{chapter_index}",
        "book_slug": book["slug"],
        "book_title": book["title"],
        "chapter_index": chapter_index,
        "chapter_title": chapter["title"],
        "skill": _skill_for_category(str(book["category"])),
        "category": book["category"],
        "difficulty": book["difficulty"],
        "prompt": chapter["practice"],
        "answer": chapter["answer"],
        "source": {
            "book_slug": book["slug"],
            "book_title": book["title"],
            "chapter_title": chapter["title"],
            "license": "Original application content; permission-cleared for this project",
        },
    }


def list_exercises(
    *,
    skill: str | None = None,
    book_slug: str | None = None,
    difficulty: str | None = None,
    limit: int = 40,
) -> list[dict[str, Any]]:
    records = [
        _exercise(book, chapter, chapter_index)
        for book in ALL_BOOKS
        for chapter_index, chapter in enumerate(book["chapters"], 1)
    ]
    return [
        record
        for record in records
        if (not skill or record["skill"] == skill)
        and (not book_slug or record["book_slug"] == book_slug)
        and (not difficulty or record["difficulty"] == difficulty)
    ][: max(1, min(limit, 1_000))]


def get_exercise(exercise_id: str) -> dict[str, Any] | None:
    for record in list_exercises(limit=1_000):
        if record["id"] == exercise_id:
            return record
    return None
