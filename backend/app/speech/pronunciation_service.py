"""Model-independent speaking analytics built on transcript and word timings."""

from __future__ import annotations

from typing import Any

from app.speech.alignment_service import align_words, calculate_alignment_score, normalize_words
from app.speech.mfa_service import MFAService
from app.speech.wav2vec2_service import score_phone_segments


def _clamp(value: float, lower: float = 0.0, upper: float = 100.0) -> float:
    return round(max(lower, min(upper, value)), 1)


def _pause_count(word_timings: list[dict[str, object]]) -> int:
    pauses = 0
    for previous, current in zip(word_timings, word_timings[1:]):
        previous_end = float(previous.get("end", 0) or 0)
        current_start = float(current.get("start", 0) or 0)
        if current_start - previous_end > 1.5:
            pauses += 1
    return pauses


def _timing_evidence(word_timings: list[dict[str, object]], duration: float) -> tuple[float | None, float | None]:
    """Return measured word activity and inter-word silence when timestamps exist."""
    if not word_timings:
        return None, None
    active = 0.0
    for word in word_timings:
        start = float(word.get("start", 0) or 0)
        end = float(word.get("end", 0) or 0)
        if end > start:
            active += end - start
    if active <= 0:
        return None, None
    pause_duration = max(0.0, duration - active) if duration > 0 else None
    return round(active, 2), round(pause_duration, 2) if pause_duration is not None else None


def analyze_speaking(
    reference_text: str,
    transcript_text: str,
    word_timings: list[dict[str, object]] | None = None,
    duration_seconds: float | None = None,
) -> dict[str, Any]:
    """Return explainable alignment, pace, pause, and feedback metrics.

    This is a pronunciation proxy based on speech recognition and timing. It does
    not claim to measure phoneme-level pronunciation quality.
    """

    aligned = align_words(reference_text, transcript_text, word_timings)
    alignment_score = calculate_alignment_score(aligned, reference_text)
    word_timings = word_timings or []
    pause_count = _pause_count(word_timings)
    spoken_word_count = len(normalize_words(transcript_text))
    duration = float(duration_seconds) if duration_seconds else 0.0
    active_speech_seconds, pause_duration_seconds = _timing_evidence(word_timings, duration)
    pace_wpm = spoken_word_count / (duration / 60) if duration > 0 and spoken_word_count else 0.0

    if 110 <= pace_wpm <= 170:
        pace_score = 100.0
    elif pace_wpm <= 0:
        pace_score = 0.0
    elif pace_wpm < 110:
        pace_score = _clamp(100 - (110 - pace_wpm) * 1.2)
    else:
        pace_score = _clamp(100 - (pace_wpm - 170) * 1.0)
    pause_score = _clamp(100 - pause_count * 12)
    fluency_score = _clamp(pace_score * 0.7 + pause_score * 0.3)
    overall_score = _clamp(alignment_score * 0.6 + fluency_score * 0.4)

    strengths: list[str] = []
    improvements: list[str] = []
    if alignment_score >= 85:
        strengths.append("Your response closely follows the reference content.")
    else:
        improvements.append("Practice the reference in short phrases to improve word accuracy.")
    if 110 <= pace_wpm <= 170:
        strengths.append("Your speaking pace is within a comfortable practice range.")
    elif pace_wpm > 0:
        improvements.append("Aim for a steady pace around 110–170 words per minute.")
    if pause_count <= 1:
        strengths.append("You maintained a generally continuous delivery.")
    else:
        improvements.append("Use shorter pauses and rehearse transitions between ideas.")
    if not strengths:
        strengths.append("You completed a measurable speaking attempt.")

    return {
        "overall_score": overall_score,
        "alignment_score": alignment_score,
        "fluency_score": fluency_score,
        "pace_wpm": round(pace_wpm, 1),
        "pause_count": pause_count,
        "duration_seconds": duration_seconds,
        "spoken_word_count": spoken_word_count,
        "active_speech_seconds": active_speech_seconds,
        "pause_duration_seconds": pause_duration_seconds,
        "transcript": transcript_text,
        "strengths": strengths,
        "improvements": improvements,
        "words": aligned,
        "pronunciation": MFAService().fallback_explanation(),
    }


def analyze_audio_pronunciation(audio_path, reference_text: str, timeout_seconds: int | None = None) -> dict[str, Any]:
    """Run real MFA + Wav2Vec2 evidence when both configured runtimes are ready.

    The returned native predictions are intentionally labelled research-only.
    This function never turns them into an IELTS pronunciation score.
    """

    try:
        alignment = MFAService().align_known_text(audio_path, reference_text, timeout_seconds)
        acoustic = score_phone_segments(audio_path, list(alignment.get("phonemes", [])))
    except Exception as exc:
        message = str(exc).strip()[:500] or "The configured pronunciation runtime did not return usable evidence."
        return {
            "method": "mfa_wav2vec2_research_runtime",
            "phoneme_level": False,
            "phoneme_evidence_available": False,
            "phoneme_correctness_available": False,
            "assessment_status": "NOT_ENOUGH_EVIDENCE",
            "message": f"Pronunciation evidence is unavailable: {message}",
        }
    return {
        **alignment,
        **acoustic,
        "method": "mfa_wav2vec2_research_runtime",
        "words": alignment.get("words", []),
        "phonemes": acoustic.get("phones", []),
        "phoneme_correctness_available": False,
        "assessment_status": "NOT_ENOUGH_EVIDENCE",
        "message": acoustic.get("message", "Research-only pronunciation evidence is available."),
    }

