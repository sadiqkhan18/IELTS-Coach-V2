from app.services.diagnostic_service import diagnostic_questions, grade_diagnostic


def test_diagnostic_exposes_questions_without_answer_keys() -> None:
    questions = diagnostic_questions()

    assert len(questions) == 8
    assert {question.skill for question in questions} == {"speaking", "writing", "reading", "listening"}
    assert all(not hasattr(question, "answer") for question in questions)


def test_diagnostic_grading_returns_skill_results_and_focus() -> None:
    answers = {question.id: question.options[0] for question in diagnostic_questions()}
    result = grade_diagnostic(answers)

    assert result.overall_band >= 4.0
    assert len(result.skill_results) == 4
    assert result.next_focus
