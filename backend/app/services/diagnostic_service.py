"""Deterministic diagnostic questions and initial band estimation."""

from collections import defaultdict

from app.schemas.diagnostic import DiagnosticQuestion, DiagnosticResult, DiagnosticSkillResult

QUESTIONS = (
    {"id": "speaking_1", "skill": "speaking", "prompt": "Which response is most developed?", "options": ["Yes.", "Yes, because it gives a reason and example.", "Maybe."], "answer": "Yes, because it gives a reason and example."},
    {"id": "speaking_2", "skill": "speaking", "prompt": "Which phrase best introduces an example?", "options": ["For example,", "In yesterday,", "Despite it is"], "answer": "For example,"},
    {"id": "writing_1", "skill": "writing", "prompt": "Which linking phrase shows contrast?", "options": ["As a result,", "However,", "For instance,"], "answer": "However,"},
    {"id": "writing_2", "skill": "writing", "prompt": "A strong conclusion should usually…", "options": ["Introduce a new topic", "Repeat every sentence", "Summarize the position and main ideas"], "answer": "Summarize the position and main ideas"},
    {"id": "reading_1", "skill": "reading", "prompt": "What should you do before reading every detail?", "options": ["Skim for structure and main ideas", "Translate every word", "Ignore the title"], "answer": "Skim for structure and main ideas"},
    {"id": "reading_2", "skill": "reading", "prompt": "True/False/Not Given requires you to…", "options": ["Use your personal opinion", "Match the statement to evidence in the text", "Choose the longest option"], "answer": "Match the statement to evidence in the text"},
    {"id": "listening_1", "skill": "listening", "prompt": "Before a listening section, you should predict…", "options": ["The exact full script", "The type of answer needed", "The speaker's private thoughts"], "answer": "The type of answer needed"},
    {"id": "listening_2", "skill": "listening", "prompt": "When checking a listening answer, spelling is…", "options": ["Not important", "Important when the answer is written", "Only relevant in Part 1"], "answer": "Important when the answer is written"},
)


def diagnostic_questions() -> list[DiagnosticQuestion]:
    return [DiagnosticQuestion.model_validate(question) for question in QUESTIONS]


def grade_diagnostic(answers: dict[str, str], assessment_id: int | None = None) -> DiagnosticResult:
    totals: dict[str, int] = defaultdict(int)
    correct: dict[str, int] = defaultdict(int)
    for question in QUESTIONS:
        totals[question["skill"]] += 1
        if answers.get(question["id"]) == question["answer"]:
            correct[question["skill"]] += 1

    results: list[DiagnosticSkillResult] = []
    for skill in ("speaking", "writing", "reading", "listening"):
        percentage = correct[skill] / totals[skill] * 100
        band = 7.0 if percentage >= 75 else 5.5 if percentage >= 50 else 4.5
        results.append(DiagnosticSkillResult(skill=skill, correct_answers=correct[skill], total_questions=totals[skill], estimated_band=band))
    overall = round(sum(result.estimated_band for result in results) / len(results) * 2) / 2
    next_focus = [result.skill for result in results if result.estimated_band < 7.0]
    return DiagnosticResult(assessment_id=assessment_id, overall_band=overall, skill_results=results, next_focus=next_focus)
