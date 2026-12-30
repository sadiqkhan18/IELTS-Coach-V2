"""Phase 4 response evaluation with an optional local Ollama provider.

The built-in evaluator is deliberately transparent and deterministic. It gives
useful practice feedback when no model is configured; Ollama can be enabled via
OLLAMA_BASE_URL for model-generated evaluation without changing the API.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

from app.ai.model_router import generate_json_with_fallback, get_model_provider


@dataclass
class Evaluation:
    overall_band: float | None
    summary: str
    criteria: list[dict[str, object]]
    strengths: list[str]
    improvements: list[str]
    grammar_notes: list[str]
    vocabulary_notes: list[str]
    evaluator_source: str
    rag_sources: list[dict[str, object]] = field(default_factory=list)

    def as_dict(self) -> dict[str, object]:
        return {
            "overall_band": self.overall_band,
            "summary": self.summary,
            "criteria": self.criteria,
            "strengths": self.strengths,
            "improvements": self.improvements,
            "grammar_notes": self.grammar_notes,
            "vocabulary_notes": self.vocabulary_notes,
            "evaluator_source": self.evaluator_source,
            "rag_sources": self.rag_sources,
        }


def _band(value: float) -> float:
    return max(4.0, min(9.0, round(value * 2) / 2))


def _local_evaluation(skill: str, response: str) -> Evaluation:
    words = re.findall(r"\b[\w'-]+\b", response)
    word_count = len(words)
    sentences = [part for part in re.split(r"[.!?]+", response) if part.strip()]
    paragraphs = [part for part in response.split("\n") if part.strip()]
    unique_ratio = len({word.lower() for word in words}) / max(word_count, 1)
    connectors = len(re.findall(r"\b(however|therefore|although|moreover|because|while|whereas|in addition)\b", response, re.I))
    grammar_flags = len(re.findall(r"\b(i has|he have|she have|they was|there is many|people is)\b", response, re.I))

    threshold = 80 if skill == "speaking" else 150 if skill == "writing" else 45
    score = 4.0
    if word_count >= threshold * 0.5:
        score += 0.5
    if word_count >= threshold:
        score += 0.5
    if word_count >= threshold * 1.5:
        score += 0.5
    if unique_ratio >= 0.5:
        score += 0.5
    if connectors >= 2:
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
        ["Try adding more precise topic vocabulary and a few natural collocations."]
        if unique_ratio < 0.45
        else ["Your response shows a healthy range of words for a short practice response."]
    )
    strengths = [
        f"You produced {word_count} words across {len(sentences)} sentence{'s' if len(sentences) != 1 else ''}.",
        "You used linking language to connect ideas." if connectors else "You kept the response focused on the prompt.",
    ]
    improvements = []
    if word_count < threshold:
        improvements.append(f"Develop the answer further; aim for about {threshold} words for this practice type.")
    if not connectors:
        improvements.append("Connect ideas with clear linking phrases such as however, therefore, or in addition.")
    if not improvements:
        improvements.append("Add one specific example and one more developed explanation in your next attempt.")
    criteria_names = (
        ["Fluency and coherence", "Lexical resource", "Grammar range", "Pronunciation"]
        if skill == "speaking"
        else ["Task response", "Coherence and cohesion", "Lexical resource", "Grammar accuracy"]
    )
    criteria = [
        {"name": criteria_names[0], "score": overall_band, "comment": "The response addresses the practice prompt with a clear central idea."},
        {"name": criteria_names[1], "score": _band(overall_band - 0.5 if not connectors else overall_band), "comment": vocabulary_notes[0]},
        {"name": criteria_names[2], "score": _band(overall_band - 0.5 if grammar_flags else overall_band), "comment": grammar_notes[0]},
        {"name": criteria_names[3], "score": overall_band if skill != "speaking" else _band(overall_band - 0.5), "comment": "Pronunciation needs an audio recording; this text-only review cannot assess it." if skill == "speaking" else "The response has a usable structure for this practice attempt."},
    ]
    return Evaluation(
        overall_band=overall_band,
        summary=f"Your current practice estimate is band {overall_band:.1f}. This is a coaching estimate based on response length, structure, vocabulary variety, and common grammar patterns.",
        criteria=criteria,
        strengths=strengths,
        improvements=improvements,
        grammar_notes=grammar_notes,
        vocabulary_notes=vocabulary_notes,
        evaluator_source="local-coach-evaluator",
        rag_sources=[],
    )


def _ollama_evaluation(skill: str, response: str, cloud_consent: bool = False) -> Evaluation | None:
    knowledge_context = ""
    rag_sources: list[dict[str, object]] = []
    try:
        from app.ai.rag_service import get_rag_service

        knowledge_context, rag_sources = get_rag_service().build_context(response, limit=3)
    except Exception:
        knowledge_context = ""
    prompt = f"""Evaluate this IELTS {skill} practice response. Return JSON only with keys: overall_band (number 0-9), summary (string), criteria (array of objects with name, score, comment), strengths (array of strings), improvements (array of strings), grammar_notes (array of strings), vocabulary_notes (array of strings). Be constructive and do not claim to assess pronunciation from text. Use the coaching notes only as guidance, and never invent source details. Response:\n{response}{knowledge_context}"""
    try:
        provider = get_model_provider(cloud_consent=True) if cloud_consent else get_model_provider()
        parsed, response_provider, _used_fallback = generate_json_with_fallback(provider, prompt)
        parsed["overall_band"] = _band(float(parsed["overall_band"]))
        provider_name = getattr(response_provider, "provider_name", "ollama")
        provider_suffix = " (Groq fallback)" if _used_fallback else ""
        parsed["evaluator_source"] = f"{provider_name}:{response_provider.model}{provider_suffix}"
        return Evaluation(
            overall_band=float(parsed["overall_band"]),
            summary=str(parsed["summary"]),
            criteria=list(parsed["criteria"]),
            strengths=list(parsed["strengths"]),
            improvements=list(parsed["improvements"]),
            grammar_notes=list(parsed["grammar_notes"]),
            vocabulary_notes=list(parsed["vocabulary_notes"]),
            evaluator_source=f"{provider_name}:{response_provider.model}{provider_suffix}",
            rag_sources=rag_sources,
        )
    except (KeyError, TypeError, ValueError, RuntimeError):
        return None


def evaluate_response(skill: str, response: str, cloud_consent: bool = False) -> Evaluation:
    evaluated = _ollama_evaluation(skill, response, cloud_consent) or _local_evaluation(skill, response)
    if not evaluated.rag_sources:
        try:
            from app.ai.rag_service import get_rag_service

            _, evaluated.rag_sources = get_rag_service().build_context(response, limit=3)
        except Exception:
            evaluated.rag_sources = []
    return evaluated
