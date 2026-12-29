from app.schemas.speech import SpeechAnalysisResponse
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
