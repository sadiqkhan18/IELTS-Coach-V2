"""Evidence-backed detail extraction for the Speaking Examiner."""

from __future__ import annotations

import re
from typing import Any

from app.ai.model_router import generate_json_with_fallback, get_model_provider
from app.ai.rag_service import get_rag_service
from app.services.module_catalog import SPEAKING_PARTS


FILLER_PATTERN = re.compile(r"\b(um+|uh+|erm+|like|you know|actually|basically)\b", re.IGNORECASE)
GRAMMAR_PATTERNS = (
    (r"\bi has\b", "Use ‘I have’ instead of ‘I has’."),
    (r"\bhe have\b", "Use ‘he has’ or ‘he has got’ instead of ‘he have’."),
    (r"\bshe have\b", "Use ‘she has’ instead of ‘she have’."),
    (r"\bthey was\b", "Use ‘they were’ instead of ‘they was’."),
    (r"\bthere is many\b", "Use ‘there are many’ for a plural noun."),
    (r"\bpeople is\b", "Use ‘people are’ because ‘people’ is plural."),
)


def detect_fillers(transcript: str) -> list[str]:
    return [match.group(0) for match in FILLER_PATTERN.finditer(transcript)]


def detect_filler_events(transcript: str, word_timings: list[dict[str, object]]) -> list[dict[str, object]]:
    """Return only transcript-supported filler events, with timestamps when available."""
    events: list[dict[str, object]] = []
    timing_index = 0
    for token in re.finditer(r"\b[A-Za-z']+\b", transcript):
        match = FILLER_PATTERN.fullmatch(token.group(0))
        timing = word_timings[timing_index] if timing_index < len(word_timings) else None
        timing_index += 1
        if not match:
            continue
        event: dict[str, object] = {"word": match.group(0), "character_start": token.start(), "character_end": token.end()}
        if timing is not None:
            if "start" in timing and "end" in timing:
                event["start"] = timing["start"]
                event["end"] = timing["end"]
        events.append(event)
    return events


def detect_grammar_findings(transcript: str) -> list[dict[str, object]]:
    findings: list[dict[str, object]] = []
    for pattern, correction in GRAMMAR_PATTERNS:
        for match in re.finditer(pattern, transcript, re.IGNORECASE):
            findings.append({"evidence": match.group(0), "correction": correction, "source": "rule_based_pattern", "character_start": match.start(), "character_end": match.end()})
    return findings


def vocabulary_analysis(transcript: str) -> dict[str, Any]:
    words = re.findall(r"\b[A-Za-z][A-Za-z'-]*\b", transcript.lower())
    unique_words = sorted(set(words))
    notable_terms = [word for word in unique_words if len(word) >= 7][:12]
    return {
        "word_count": len(words),
        "unique_word_count": len(unique_words),
        "unique_word_ratio": round(len(unique_words) / max(len(words), 1), 3),
        "notable_terms": notable_terms,
        "status": "rule_based_evidence",
    }


def _rag_context(query: str) -> tuple[str, list[dict[str, Any]]]:
    try:
        return get_rag_service().build_context(query, limit=3)
    except Exception:
        return "", []


def generate_sample_answer(part: int, prompt: str, cloud_consent: bool = False) -> tuple[str | None, str, list[dict[str, Any]]]:
    context, sources = _rag_context(f"IELTS Speaking Part {part} sample response criteria for: {prompt}")
    try:
        provider = get_model_provider(cloud_consent=True) if cloud_consent else get_model_provider()
        parsed, response_provider, _used_fallback = generate_json_with_fallback(provider, (
            f"""Create one illustrative IELTS Speaking Part {part} practice answer for this prompt: {prompt}
Return JSON only: {{\"sample_answer\": \"...\"}}. Keep it natural and clearly illustrative, not an official Band 9 answer. Do not mention unavailable personal facts.{context}"""
        ))
        sample = parsed.get("sample_answer")
        if isinstance(sample, str) and sample.strip():
            # Keep the existing response contract; model_versions records the
            # actual provider on the parent feedback object.
            return sample.strip(), "groq" if getattr(response_provider, "provider_name", "ollama") == "groq" else "qwen3", sources
    except Exception:
        pass
    return None, "unavailable", sources


def generate_follow_up(part: int, prompt: str, transcript: str, cloud_consent: bool = False) -> tuple[list[str], str, list[dict[str, Any]]]:
    context, sources = _rag_context(f"IELTS Speaking Part {part} follow-up question for prompt {prompt} and answer {transcript}")
    try:
        provider = get_model_provider(cloud_consent=True) if cloud_consent else get_model_provider()
        parsed, response_provider, _used_fallback = generate_json_with_fallback(provider, (
            f"""Generate one relevant IELTS Speaking Part {part} examiner follow-up question.
Prompt: {prompt}
Candidate answer: {transcript}
Return JSON only: {{\"questions\": [\"one question\"]}}. Ask a question that naturally develops the candidate's answer and do not grade the candidate.{context}"""
        ))
        questions = parsed.get("questions")
        if isinstance(questions, list):
            clean = [str(question).strip() for question in questions if str(question).strip()][:2]
            if clean:
                # Keep the existing response contract; the caller records the
                # actual provider separately for diagnostics.
                return clean, "groq" if getattr(response_provider, "provider_name", "ollama") == "groq" else "qwen3", sources
    except Exception:
        pass
    catalog = next((item for item in SPEAKING_PARTS if item["part"] == part), None)
    fallback = [question for question in (catalog or {}).get("questions", []) if question != prompt]
    return fallback[:1], "catalog_fallback", sources
