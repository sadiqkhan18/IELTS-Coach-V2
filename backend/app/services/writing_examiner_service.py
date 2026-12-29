"""Task-aware IELTS Writing Task 1 and Task 2 examiner."""

from __future__ import annotations

import re
from hashlib import sha256
from collections.abc import Mapping

from app.ai.model_router import generate_json_with_fallback, get_model_provider
from app.ai.rag_service import get_rag_service
from app.services.evaluator_service import Evaluation, _band

TASK_MINIMUMS = {"task1": 150, "task2": 250}
TASK_LABELS = {"task1": "IELTS Writing Task 1", "task2": "IELTS Writing Task 2"}
TASK_CRITERIA = {
    "task1": ["Task achievement", "Coherence and cohesion", "Lexical resource", "Grammatical range and accuracy"],
    "task2": ["Task response", "Coherence and cohesion", "Lexical resource", "Grammatical range and accuracy"],
}


def word_count(response: str) -> int:
    return len(re.findall(r"\b[\w'-]+\b", response))


_DRAFT_CORRECTION_RULES: tuple[tuple[str, str, str, str], ...] = (
    (r"\bi\s+has\b", "I have", "grammar", "Check subject–verb agreement: the subject ‘I’ takes ‘have’."),
    (r"\bhe\s+have\b", "he has", "grammar", "Check subject–verb agreement: ‘he’ takes ‘has’."),
    (r"\bshe\s+have\b", "she has", "grammar", "Check subject–verb agreement: ‘she’ takes ‘has’."),
    (r"\bthey\s+was\b", "they were", "grammar", "Use the plural past form ‘were’ with ‘they’."),
    (r"\bpeople\s+is\b", "people are", "grammar", "‘People’ is plural, so use ‘are’."),
    (r"\bthere\s+is\s+many\b", "there are many", "grammar", "Use ‘there are’ with the plural noun ‘many’."),
    (r"\brecieve\b", "receive", "spelling", "Check the spelling of this common word."),
    (r"\bseperate\b", "separate", "spelling", "Check the spelling of this word."),
    (r"\benviroment\b", "environment", "spelling", "Check the spelling of this topic word."),
    (r"\bdefinately\b", "definitely", "spelling", "Check the spelling of this adverb."),
    (r"\boccured\b", "occurred", "spelling", "Check the spelling of this past-tense verb."),
)


def _draft_annotation(
    response: str,
    match: re.Match[str],
    suggestion: str,
    category: str,
    explanation: str,
    revision: int,
) -> dict[str, object]:
    start, end = match.start(), match.end()
    original = response[start:end]
    if start < 0 or end > len(response) or start >= end:
        raise ValueError("Draft annotation has invalid text positions")
    return {
        "issue_id": sha256(f"{category}|{start}|{end}|{original}|{suggestion}".encode("utf-8")).hexdigest()[:16],
        "original": original,
        "suggestion": suggestion,
        "explanation": explanation,
        "category": category,
        "start": start,
        "end": end,
        "revision": revision,
        "source": "deterministic_surface_rule",
        "uncertainty": "Surface evidence only; confirm the suggestion in context before accepting it.",
    }


def analyze_writing_draft(
    task_type: str,
    writing_type: str,
    prompt: str,
    response: str,
    revision: int,
    include_estimate: bool = False,
) -> dict[str, object]:
    """Return deterministic draft evidence without silently rewriting text.

    The default path is deliberately local and cheap enough for debounced
    editor updates.  The existing examiner is only invoked when the caller
    explicitly requests a review and the task minimum has been reached.
    """

    if task_type not in TASK_MINIMUMS:
        raise ValueError("Unsupported writing task type")
    if writing_type not in {"academic", "general"}:
        raise ValueError("Unsupported writing type")
    count = word_count(response)
    minimum = TASK_MINIMUMS[task_type]
    annotations: list[dict[str, object]] = []

    for pattern, suggestion, category, explanation in _DRAFT_CORRECTION_RULES:
        for match in re.finditer(pattern, response, flags=re.IGNORECASE):
            annotations.append(_draft_annotation(response, match, suggestion, category, explanation, revision))

    for match in re.finditer(r"\b([A-Za-z][A-Za-z'-]{2,})(\s+\1\b)", response, flags=re.IGNORECASE):
        annotations.append(_draft_annotation(
            response,
            match,
            match.group(1),
            "vocabulary",
            "Avoid repeating the same word immediately; combine or rephrase the sentence.",
            revision,
        ))

    for match in re.finditer(r"\s+([,.!?])", response):
        annotations.append(_draft_annotation(
            response,
            match,
            match.group(1),
            "grammar",
            "Remove the space before punctuation so the sentence reads naturally.",
            revision,
        ))

    annotations.sort(key=lambda item: (int(item["start"]), int(item["end"])))
    non_overlapping: list[dict[str, object]] = []
    last_end = -1
    for annotation in annotations:
        if int(annotation["start"]) >= last_end:
            non_overlapping.append(annotation)
            last_end = int(annotation["end"])
        if len(non_overlapping) >= 30:
            break

    paragraphs = [part for part in response.split("\n") if part.strip()]
    suggestions: list[str] = []
    if count < minimum:
        suggestions.append(f"Continue drafting: {minimum - count} more words are needed for {task_type.title()}.")
    else:
        suggestions.append("Minimum length reached. Submit only when you are ready for the full examiner review.")
    if response.strip() and len(paragraphs) < 3:
        suggestions.append("Use clear paragraphs to separate the introduction, developed ideas, and conclusion where appropriate.")
    if response.strip() and not re.search(r"\b(however|therefore|although|moreover|because|while|whereas|in addition|overall)\b", response, re.I):
        suggestions.append("Check the links between ideas and add precise cohesive devices where they clarify the relationship.")
    if re.search(r"\b(good|bad|thing|things|nice)\b", response, re.I):
        suggestions.append("Replace vague vocabulary with a more precise word that matches your meaning.")
    if not response.strip():
        suggestions = [f"Start your {TASK_LABELS[task_type]} response. Your draft is saved locally as you type."]

    analysis_key = f"{task_type}|{writing_type}|{prompt}|{response}|{revision}".encode("utf-8")
    analysis_id = sha256(analysis_key).hexdigest()[:16]
    feedback = None
    if include_estimate and count >= minimum:
        _, evaluation = evaluate_writing_response(task_type, prompt, response)
        feedback = evaluation.as_dict()

    return {
        "task_type": task_type,
        "writing_type": writing_type,
        "analysis_id": analysis_id,
        "revision": revision,
        "offset_encoding": "unicode_code_points",
        "word_count": count,
        "minimum_words": minimum,
        "minimum_reached": count >= minimum,
        "ready_for_submission": len(response.strip()) >= 20,
        "annotations": non_overlapping,
        "suggestions": suggestions,
        "feedback": feedback,
    }


def _local_writing_evaluation(task_type: str, prompt: str, response: str) -> Evaluation:
    minimum = TASK_MINIMUMS[task_type]
    words = re.findall(r"\b[\w'-]+\b", response)
    count = len(words)
    paragraphs = [part for part in response.split("\n") if part.strip()]
    unique_ratio = len({word.lower() for word in words}) / max(count, 1)
    connectors = len(
        re.findall(r"\b(however|therefore|although|moreover|because|while|whereas|in addition|overall)\b", response, re.I)
    )
    grammar_flags = len(re.findall(r"\b(i has|he have|she have|they was|there is many|people is)\b", response, re.I))

    score = 4.0
    if count >= minimum:
        score += 0.5
    if count >= minimum * 1.15:
        score += 0.5
    if len(paragraphs) >= 3:
        score += 0.5
    if connectors >= 3:
        score += 0.5
    if unique_ratio >= 0.5:
        score += 0.5
    if grammar_flags:
        score -= 0.5
    overall_band = _band(score)

    grammar_notes = (
        ["Review subject–verb agreement in the highlighted patterns."]
        if grammar_flags
        else ["No common subject–verb agreement pattern was detected in this quick review."]
    )
    vocabulary_notes = (
        ["Use more precise topic vocabulary and natural collocations."]
        if unique_ratio < 0.45
        else ["Your response shows a useful range of vocabulary for this practice attempt."]
    )
    improvements: list[str] = []
    if count < minimum:
        improvements.append(f"Write at least {minimum} words to meet the IELTS {task_type.title()} minimum.")
    if len(paragraphs) < 3:
        improvements.append("Organise the response into a clear introduction, developed body paragraphs, and conclusion where appropriate.")
    if not connectors:
        improvements.append("Use precise linking language to make relationships between ideas clear.")
    if not improvements:
        improvements.append("Support each main idea with a specific explanation or example in the next attempt.")

    criteria_names = TASK_CRITERIA[task_type]
    criteria = [
        {"name": criteria_names[0], "score": overall_band, "comment": f"The response is {count} words; this quick estimate considers coverage of the {TASK_LABELS[task_type]} task."},
        {"name": criteria_names[1], "score": _band(overall_band - 0.5 if len(paragraphs) < 3 else overall_band), "comment": "Paragraphing and linking language were reviewed as structural signals."},
        {"name": criteria_names[2], "score": _band(overall_band - 0.5 if unique_ratio < 0.45 else overall_band), "comment": vocabulary_notes[0]},
        {"name": criteria_names[3], "score": _band(overall_band - 0.5 if grammar_flags else overall_band), "comment": grammar_notes[0]},
    ]
    rag_sources: list[dict[str, object]] = []
    try:
        _, rag_sources = get_rag_service().build_context(
            f"{TASK_LABELS[task_type]} {prompt}",
            limit=3,
            filters={"skill": "writing"},
        )
    except Exception:
        rag_sources = []
    return Evaluation(
        overall_band=overall_band,
        summary=f"Your {TASK_LABELS[task_type]} coaching estimate is band {overall_band:.1f}. It is based on task length, organisation, vocabulary variety, linking, and common grammar patterns.",
        criteria=criteria,
        strengths=[f"You produced {count} words.", "You established a recognisable response structure." if len(paragraphs) >= 3 else "You engaged with the writing prompt."],
        improvements=improvements,
        grammar_notes=grammar_notes,
        vocabulary_notes=vocabulary_notes,
        evaluator_source="local-writing-examiner",
        rag_sources=rag_sources,
    )


def _ollama_writing_evaluation(task_type: str, prompt: str, response: str, cloud_consent: bool = False) -> Evaluation | None:
    rag_context = ""
    rag_sources: list[dict[str, object]] = []
    try:
        rag_context, rag_sources = get_rag_service().build_context(f"{TASK_LABELS[task_type]} {prompt}", limit=3)
    except Exception:
        rag_context = ""
    examiner_prompt = f"""Act as a careful IELTS writing examiner for {TASK_LABELS[task_type]}. Task prompt: {prompt}\nCandidate response: {response}\nReturn JSON only with keys: overall_band (number 0-9), summary (string), criteria (array of exactly four objects with name, score, comment), strengths (array of strings), improvements (array of strings), grammar_notes (array of strings), vocabulary_notes (array of strings). Use the official-style criteria for this task type. Be constructive, do not invent task details, and identify that the result is a coaching estimate rather than an official score. Use the retrieved notes only as guidance.{rag_context}"""
    try:
        provider = get_model_provider(cloud_consent=True) if cloud_consent else get_model_provider()
        parsed, response_provider, _used_fallback = generate_json_with_fallback(provider, examiner_prompt)
        provider_name = getattr(response_provider, "provider_name", "ollama")
        provider_suffix = " (Groq fallback)" if _used_fallback else ""
        criteria = _validated_criteria(parsed.get("criteria"), task_type)
        strengths = _validated_string_list(parsed.get("strengths"))
        improvements = _validated_string_list(parsed.get("improvements"))
        grammar_notes = _validated_string_list(parsed.get("grammar_notes"))
        vocabulary_notes = _validated_string_list(parsed.get("vocabulary_notes"))
        summary = parsed.get("summary")
        overall_band = parsed.get("overall_band")
        if not isinstance(summary, str) or not summary.strip() or isinstance(overall_band, bool):
            raise ValueError("Ollama writing feedback has invalid summary or overall band")
        overall_value = float(overall_band)
        if not 0 <= overall_value <= 9:
            raise ValueError("Ollama writing band is outside the IELTS range")
        return Evaluation(
            overall_band=_band(overall_value),
            summary=_ensure_estimate_label(summary),
            criteria=criteria,
            strengths=strengths,
            improvements=improvements,
            grammar_notes=grammar_notes,
            vocabulary_notes=vocabulary_notes,
            evaluator_source=f"{provider_name}:{response_provider.model}{provider_suffix}",
            rag_sources=rag_sources,
        )
    except (KeyError, TypeError, ValueError, RuntimeError):
        return None


def _validated_string_list(value: object) -> list[str]:
    if not isinstance(value, list) or not all(isinstance(item, str) and item.strip() for item in value):
        raise ValueError("Ollama writing feedback contains an invalid string list")
    return [item.strip() for item in value]


def _validated_criteria(value: object, task_type: str) -> list[dict[str, object]]:
    if not isinstance(value, list) or len(value) != 4:
        raise ValueError("Ollama writing feedback must contain exactly four criteria")
    criteria: list[dict[str, object]] = []
    for expected_name, item in zip(TASK_CRITERIA[task_type], value):
        if not isinstance(item, Mapping) or isinstance(item.get("score"), bool):
            raise ValueError("Ollama writing feedback contains an invalid criterion")
        comment = item.get("comment")
        score = item.get("score")
        if not isinstance(comment, str) or not comment.strip():
            raise ValueError("Ollama writing criterion comment is required")
        try:
            score_value = float(score)
        except (TypeError, ValueError) as exc:
            raise ValueError("Ollama writing criterion score is invalid") from exc
        if not 0 <= score_value <= 9:
            raise ValueError("Ollama writing criterion score is outside the IELTS range")
        criteria.append({"name": expected_name, "score": _band(score_value), "comment": comment.strip()})
    return criteria


def _ensure_estimate_label(summary: str) -> str:
    if "estimate" in summary.lower():
        return summary.strip()
    return f"Coaching estimate: {summary.strip()}"


def evaluate_writing_response(task_type: str, prompt: str, response: str, cloud_consent: bool = False) -> tuple[int, Evaluation]:
    if task_type not in TASK_MINIMUMS:
        raise ValueError("Unsupported writing task type")
    count = word_count(response)
    evaluation = _ollama_writing_evaluation(task_type, prompt, response, cloud_consent) or _local_writing_evaluation(task_type, prompt, response)
    return count, evaluation


def combine_writing_evaluations(task1: Evaluation, task2: Evaluation) -> Evaluation:
    """Combine Task 1 and Task 2 with IELTS-style Task 2 double weighting."""

    combined_band = _band((task1.overall_band + (2 * task2.overall_band)) / 3)
    criteria = []
    for first, second in zip(task1.criteria, task2.criteria):
        first_score = float(first["score"])
        second_score = float(second["score"])
        criteria.append({
            "name": str(second["name"]),
            "score": _band((first_score + (2 * second_score)) / 3),
            "comment": "Weighted summary of the separate Task 1 and Task 2 coaching reviews.",
        })
    return Evaluation(
        overall_band=combined_band,
        summary=(f"Combined coaching estimate: Task 1 band {task1.overall_band:.1f} and "
                 f"Task 2 band {task2.overall_band:.1f}, with Task 2 weighted twice."),
        criteria=criteria,
        strengths=["Both writing tasks were evaluated separately.", *task2.strengths[:1]],
        improvements=[*task1.improvements[:1], *task2.improvements[:1]],
        grammar_notes=[*task1.grammar_notes[:1], *task2.grammar_notes[:1]],
        vocabulary_notes=[*task1.vocabulary_notes[:1], *task2.vocabulary_notes[:1]],
        evaluator_source="writing-mock-combined",
        rag_sources=[*task1.rag_sources, *task2.rag_sources],
    )
