"""Regression coverage for live content and answer-interface fixes."""

from app.services.grammar_bank import GRAMMAR_QUESTIONS
from app.services.vocabulary_catalog import CATALOG, REVIEWED_CATALOG


def test_vocabulary_source_size_and_reviewed_subset_are_explicit() -> None:
    assert len(CATALOG) == 413
    assert len(REVIEWED_CATALOG) >= 20
    assert all(entry.urdu_meaning == "" for entry in REVIEWED_CATALOG)
    assert all(not entry.definition.startswith("A useful") for entry in REVIEWED_CATALOG)


def test_grammar_guided_choices_cover_all_exercise_types() -> None:
    assert len(GRAMMAR_QUESTIONS) == 180
    assert {item["question_type"] for item in GRAMMAR_QUESTIONS} == {"multiple_choice", "fill_blank", "correction", "selection", "transformation"}
    assert all(len(item["options"]) == 4 for item in GRAMMAR_QUESTIONS)
    assert all(item["answer"] in item["options"] for item in GRAMMAR_QUESTIONS)
    assert all(len(set(item["options"])) == 4 for item in GRAMMAR_QUESTIONS)
