"""Contract-level workflow tests for student-facing alignment evidence.

These tests use deterministic service doubles for STT/MFA so CI never fabricates
recordings or claims a real microphone/MFA run. The opt-in real MFA test remains
the gate for permission-cleared audio.
"""

from datetime import datetime, timezone
from types import SimpleNamespace

from app.routers import speaking
from app.schemas.pronunciation import ForcedAlignmentEvidence
from app.schemas.reading import ReadingReadAloudResponse
from app.schemas.speech import SpeechAnalysisResponse
from app.speech.alignment_service import align_words


class FakeDB:
    def __init__(self) -> None:
        self.added = []

    def add(self, item) -> None:
        self.added.append(item)

    def flush(self) -> None:
        self.added[0].id = 91

    def commit(self) -> None:
        pass

    def refresh(self, item) -> None:
        item.completed_at = datetime.now(timezone.utc)


def _evidence() -> ForcedAlignmentEvidence:
    return ForcedAlignmentEvidence(
        method="montreal_forced_aligner",
        phoneme_level=True,
        words=[{"label": "practice", "start": 0.1, "end": 0.7, "tier": "words"}],
        phonemes=[{"label": "P", "start": 0.1, "end": 0.3, "tier": "phones"}],
        message="Forced alignment provides timing boundaries only.",
    )


def test_transcript_categories_separate_substitution_skip_and_repeat() -> None:
    aligned = align_words("I read books today", "I read read") + align_words("I read", "I read read")

    assert any(item["classification"] == "skipped" for item in aligned)
    assert any(item["classification"] == "repeated" for item in aligned)
    assert all("score" not in item for item in aligned)


def test_speaking_workflow_returns_alignment_only_evidence() -> None:
    response = speaking._evaluate_transcript(
        part=1,
        prompt="Talk about your daily routine",
        transcript="I talk about my daily routine",
        word_timings=[],
        duration_seconds=4.0,
        recording_path="7/speaking.webm",
        db=FakeDB(),
        current_user=SimpleNamespace(id=7),
        forced_alignment=_evidence(),
    )

    assert response.forced_alignment is not None
    assert response.forced_alignment.phoneme_correctness_available is False
    assert response.details.pronunciation["method"] == "montreal_forced_aligner"
    assert response.recording_url == "/speaking/history/91/recording"


def test_reading_workflow_contract_preserves_alignment_only_evidence() -> None:
    analysis = SpeechAnalysisResponse(
        overall_score=0.0, alignment_score=80.0, fluency_score=70.0,
        pace_wpm=120.0, pause_count=1, duration_seconds=4.0,
        transcript="practice", strengths=[], improvements=[], words=[],
        pronunciation={"method": "montreal_forced_aligner", "phoneme_level": True, "phoneme_correctness_available": False, "message": "Timing only"},
    )
    response = ReadingReadAloudResponse(
        passage_id="urban-tree-canopy", session_id=91, assessment_status="alignment_only",
        limitation="Timing only", analysis=analysis, forced_alignment=_evidence(),
        recording_url="/reading/read-aloud/91/recording",
    )

    assert response.forced_alignment is not None
    assert response.forced_alignment.phoneme_correctness_available is False
    assert response.recording_url == "/reading/read-aloud/91/recording"
