from datetime import datetime, timezone
from types import SimpleNamespace

from app.routers.speaking import _valid_prompt, complete_speaking_mock, speaking_catalog
from app.schemas.speaking import SpeakingMockCompleteRequest
from app.services.speaking_catalog import SPEAKING_CATALOG, validate_speaking_catalog
from app.services.speaking_detail_service import detect_grammar_findings


def test_phase05_question_bank_has_reviewed_targets() -> None:
    validate_speaking_catalog()
    assert len(SPEAKING_CATALOG["part_1"]) == 50
    assert len(SPEAKING_CATALOG["part_2"]) == 20
    assert len(SPEAKING_CATALOG["part_3"]) == 40
    assert len({item["prompt"] for items in SPEAKING_CATALOG.values() for item in items}) == 110


def test_phase05_expanded_prompts_are_valid_without_changing_legacy_module_shape() -> None:
    assert _valid_prompt(1, SPEAKING_CATALOG["part_1"][49]["prompt"])
    assert _valid_prompt(2, SPEAKING_CATALOG["part_2"][19]["prompt"])
    assert _valid_prompt(3, SPEAKING_CATALOG["part_3"][39]["prompt"])
    response = speaking_catalog(SimpleNamespace(id=7))
    assert (response.part_1_count, response.part_2_count, response.part_3_count) == (50, 20, 40)


def test_phase05_corrections_include_transcript_offsets() -> None:
    findings = detect_grammar_findings("I has a useful skill.")
    assert findings[0]["evidence"] == "I has"
    assert findings[0]["character_start"] == 0
    assert findings[0]["character_end"] == 5


def test_phase05_mock_summary_persists_audio_and_text_evidence_honestly() -> None:
    class FakeDB:
        def __init__(self):
            self.added = []

        def add(self, item):
            self.added.append(item)

        def flush(self):
            self.added[0].id = 505

        def commit(self):
            pass

        def refresh(self, item):
            item.completed_at = datetime.now(timezone.utc)

    prompts = [SPEAKING_CATALOG["part_1"][0]["prompt"], SPEAKING_CATALOG["part_2"][0]["prompt"], SPEAKING_CATALOG["part_3"][0]["prompt"]]
    result = complete_speaking_mock(
        SpeakingMockCompleteRequest(turns=[
            {"part": 1, "prompt": prompts[0], "transcript": "I enjoy it.", "evidence_mode": "audio", "session_id": 1, "score": 6.5},
            {"part": 2, "prompt": prompts[1], "transcript": "I remember it.", "evidence_mode": "text", "session_id": None, "score": None},
            {"part": 3, "prompt": prompts[2], "transcript": "It depends.", "evidence_mode": "audio", "session_id": 2, "score": 6.0},
        ], duration_seconds=720, attempt_id="mock-attempt-505"),
        FakeDB(),
        SimpleNamespace(id=7),
    )
    assert result.session_id == 505
    assert result.audio_turns == 2
    assert result.text_only_turns == 1
    assert result.assessment_status == "feedback_only"
    assert result.mean_coaching_band is None
    assert result.pronunciation_status == "alignment_evidence_only"
