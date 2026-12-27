"""Deterministic Reading grading with server-owned answer keys and evidence."""

from __future__ import annotations

import re

from app.schemas.reading import ReadingAnswerResult
from app.services.reading_catalog import ReadingPassage, ReadingQuestion


def _normalise(value: str) -> str:
    value = value.lower().replace("-", " ")
    value = re.sub(r"(?<=\d),(?=\d)", "", value)
    return " ".join(re.findall(r"[a-z0-9]+(?:'[a-z0-9]+)?", value))


def _evidence_offsets(passage_text: str, evidence: str) -> tuple[int | None, int | None]:
    """Return a stable source span for an authored evidence phrase."""

    trimmed = evidence.rstrip('.,;:!?"')
    start = passage_text.casefold().find(trimmed.casefold())
    if start < 0 and "..." in evidence:
        start = passage_text.casefold().find(evidence.split("...", 1)[0].strip().casefold())
    if start < 0:
        return None, None
    return start, min(len(passage_text), start + len(trimmed))


def _is_correct(question: ReadingQuestion, selected: str | None) -> bool:
    if not selected:
        return False
    word_limit = question.get("word_limit")
    if word_limit is not None and len(_normalise(selected).split()) > word_limit:
        return False
    candidate = _normalise(selected)
    accepted = {_normalise(question["answer"]), *(_normalise(item) for item in question["accepted_answers"])}
    if question["question_type"] == "matching_headings" and "." in selected:
        candidate = _normalise(selected.split(".", 1)[0])
    return candidate in accepted


def grade_reading(passage: ReadingPassage, answers: dict[str, str]) -> tuple[list[ReadingAnswerResult], int, float]:
    results: list[ReadingAnswerResult] = []
    for question in passage["questions"]:
        selected = answers.get(question["id"])
        results.append(
            ReadingAnswerResult(
                question_id=question["id"],
                question_type=question["question_type"],
                correct=_is_correct(question, selected),
                selected_answer=selected,
                correct_answer=question["answer"],
                evidence=question["evidence"],
                evidence_start=_evidence_offsets(passage["passage"], question["evidence"])[0],
                evidence_end=_evidence_offsets(passage["passage"], question["evidence"])[1],
                explanation=question["explanation"],
            )
        )
    correct = sum(1 for result in results if result.correct)
    percentage = round(correct / len(results) * 100, 1) if results else 0.0
    return results, correct, percentage
