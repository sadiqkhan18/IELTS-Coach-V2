"""Speaking examiner orchestration over transcript and timing evidence."""

from __future__ import annotations

from app.schemas.speech import SpeechAnalysisResponse
from app.services.evaluator_service import Evaluation, _band, evaluate_response

SPEAKING_CRITERIA = [
    "Fluency and coherence",
    "Lexical resource",
    "Grammatical range and accuracy",
    "Pronunciation",
]


def _criterion_score(value: object, fallback: float) -> float:
    try:
        return _band(float(value))
    except (TypeError, ValueError):
        return fallback


def evaluate_speaking_attempt(transcript: str, analysis: SpeechAnalysisResponse, cloud_consent: bool = False) -> Evaluation:
    text_evaluation = evaluate_response("speaking", transcript, cloud_consent)
    phoneme_score_available = bool(analysis.pronunciation.get("phoneme_correctness_available"))
    speech_band = _band(4.0 + (analysis.overall_score / 100.0) * 5.0) if phoneme_score_available else None
    source_criteria = text_evaluation.criteria if isinstance(text_evaluation.criteria, list) else []
    criteria = []
    for index, name in enumerate(SPEAKING_CRITERIA):
        source = source_criteria[index] if index < len(source_criteria) and isinstance(source_criteria[index], dict) else {}
        score = speech_band if index == 3 else _criterion_score(source.get("score"), text_evaluation.overall_band)
        if index == 3:
            comment = "Not enough evidence: transcript, pace, and pause timing cannot establish pronunciation correctness or an IELTS pronunciation band."
        else:
            comment = str(source.get("comment", "Transcript-based coaching feedback."))
        criteria.append({"name": name, "score": score, "comment": comment})
    summary = text_evaluation.summary
    if "estimate" not in summary.lower():
        summary = f"Coaching estimate: {summary}"
    overall_band = _band((text_evaluation.overall_band * 0.7) + (speech_band * 0.3)) if speech_band is not None else None
    return Evaluation(
        overall_band=overall_band,
        summary=summary,
        criteria=criteria,
        strengths=[*text_evaluation.strengths, *analysis.strengths[:1]],
        improvements=[*text_evaluation.improvements, *analysis.improvements[:2]],
        grammar_notes=text_evaluation.grammar_notes,
        vocabulary_notes=text_evaluation.vocabulary_notes,
        evaluator_source=f"{text_evaluation.evaluator_source}+speech-timing",
        rag_sources=text_evaluation.rag_sources,
    )
