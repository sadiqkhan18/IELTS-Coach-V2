from app.schemas.speech import SpeechAnalysisResponse
from app.services.evaluator_service import Evaluation
from app.services import speaking_examiner_service
from app.services.speaking_examiner_service import evaluate_speaking_attempt


def _analysis() -> SpeechAnalysisResponse:
    return SpeechAnalysisResponse(
        overall_score=82.0,
        alignment_score=90.0,
        fluency_score=75.0,
        pace_wpm=132.0,
        pause_count=1,
        duration_seconds=30.0,
        spoken_word_count=11,
        active_speech_seconds=5.0,
        pause_duration_seconds=25.0,
        transcript="I enjoy learning languages because it helps me communicate with people.",
        strengths=["The response follows the reference content."],
        improvements=["Develop one example."],
        words=[],
        pronunciation={"method": "transcript_timing_proxy", "phoneme_level": False, "message": "No phoneme score."},
    )


def test_speaking_examiner_returns_four_criteria_and_discloses_proxy() -> None:
    result = evaluate_speaking_attempt(_analysis().transcript, _analysis())

    assert [criterion["name"] for criterion in result.criteria] == [
        "Fluency and coherence", "Lexical resource", "Grammatical range and accuracy", "Pronunciation"
    ]
    assert "Not enough evidence" in result.criteria[3]["comment"]
    assert "estimate" in result.summary.lower()
    assert result.criteria[3]["score"] is None
    assert result.overall_band is None


def test_speaking_examiner_can_complete_only_with_validated_pronunciation(monkeypatch) -> None:
    monkeypatch.setattr(speaking_examiner_service, "evaluate_response", lambda *_args: Evaluation(
        overall_band=6.5,
        summary="A supported coaching estimate.",
        criteria=[{"name": name, "score": 6.5, "comment": "Evidence-backed criterion."} for name in [
            "Fluency and coherence", "Lexical resource", "Grammatical range and accuracy", "Pronunciation"
        ]],
        strengths=[], improvements=[], grammar_notes=[], vocabulary_notes=[], evaluator_source="test",
    ))
    analysis = _analysis()
    analysis.pronunciation = {
        "method": "validated_acoustic_scorer",
        "phoneme_level": True,
        "phoneme_correctness_available": True,
        "message": "Validated acoustic evidence is available.",
    }

    result = evaluate_speaking_attempt(analysis.transcript, analysis)

    assert result.overall_band is not None
    assert all(item["score"] is not None for item in result.criteria)
