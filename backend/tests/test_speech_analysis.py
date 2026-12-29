from app.speech.alignment_service import align_words, calculate_alignment_score
from app.speech.audio_service import AudioInputError, _audio_suffix
from app.speech.pronunciation_service import analyze_speaking
from app.speech.mfa_service import MFAAlignmentTimeout, MFAService
import subprocess


class FakeUpload:
    def __init__(self, filename: str) -> None:
        self.filename = filename


def test_alignment_marks_missing_and_unexpected_words() -> None:
    aligned = align_words("I enjoy reading books", "I enjoy books today")

    assert any(item["status"] == "missing" and item["reference"] == "reading" for item in aligned)
    assert any(item["status"] == "unexpected" and item["actual"] == "today" for item in aligned)
    assert calculate_alignment_score(aligned, "I enjoy reading books") == 75.0


def test_alignment_preserves_offsets_timing_and_repeated_positions() -> None:
    aligned = align_words(
        "Read the book book today",
        "Read the book book book today",
        [{"word": "Read", "start": 0.0, "end": 0.2}, {"word": "the", "start": 0.3, "end": 0.4}, {"word": "book", "start": 0.5, "end": 0.7}, {"word": "book", "start": 0.8, "end": 1.0}, {"word": "book", "start": 1.1, "end": 1.3}, {"word": "today", "start": 1.4, "end": 1.7}],
    )

    repeated = [item for item in aligned if item.get("classification") == "repeated"]
    assert repeated
    assert repeated[0]["actual_index"] == 4
    assert repeated[0]["actual_start"] == 1.1
    assert all(item.get("reference_start") is not None for item in aligned if item.get("reference") is not None)


def test_alignment_marks_unattempted_reference_tail_for_contiguous_partial_recording() -> None:
    aligned = align_words("Read the book today", "book today")

    assert any(item["classification"] == "unattempted" and item["reference"] == "read" for item in aligned)
    assert any(item["status"] == "match" and item["reference"] == "today" for item in aligned)


def test_alignment_reports_missing_timestamps_without_inventing_them() -> None:
    aligned = align_words("Read the book", "Read the book", [])

    assert all(item["timestamp_available"] is False for item in aligned)
    assert all(item["actual_start"] is None and item["actual_end"] is None for item in aligned)


def test_alignment_accepts_orthographic_variants_without_calling_them_pronunciation_errors() -> None:
    aligned = align_words("The colour is in the centre", "The color is in the center")

    assert all(item["classification"] == "matched" for item in aligned)
    assert [item["match_kind"] for item in aligned] == ["exact", "accepted_variant", "exact", "exact", "exact", "accepted_variant"]
    assert all(item["pronunciation_status"] == "NOT_ENOUGH_EVIDENCE" for item in aligned)


def test_alignment_identifies_reordered_reference_tokens() -> None:
    aligned = align_words("Read the book today", "Read the today book")

    assert any(item["classification"] == "out_of_order" for item in aligned)
    assert all(item["pronunciation_status"] == "NOT_ENOUGH_EVIDENCE" for item in aligned)


def test_alignment_assigns_stable_ids_to_reference_and_extra_tokens() -> None:
    aligned = align_words("Read the book", "Read the book book")

    assert [item["id"] for item in aligned if item["reference"]] == ["reference-0", "reference-1", "reference-2"]
    assert any(item["id"] == "actual-3" and item["match_kind"] == "repeated" for item in aligned)


def test_speaking_analysis_calculates_pace_pauses_and_feedback() -> None:
    result = analyze_speaking(
        reference_text="I enjoy reading books",
        transcript_text="I enjoy reading books",
        word_timings=[
            {"word": "I", "start": 0.0, "end": 0.5},
            {"word": "enjoy", "start": 0.7, "end": 1.2},
            {"word": "reading", "start": 1.4, "end": 2.0},
            {"word": "books", "start": 2.2, "end": 2.8},
        ],
        duration_seconds=2.8,
    )

    assert result["alignment_score"] == 100.0
    assert result["pause_count"] == 0
    assert result["pace_wpm"] > 0
    assert result["overall_score"] > 50
    assert result["strengths"]
    assert result["pronunciation"]["phoneme_level"] is False


def test_audio_upload_accepts_supported_formats() -> None:
    assert _audio_suffix(FakeUpload(filename="practice.webm")) == ".webm"


def test_audio_upload_rejects_unsupported_formats() -> None:
    upload = FakeUpload(filename="practice.exe")

    try:
        _audio_suffix(upload)
    except AudioInputError as exc:
        assert "Unsupported audio format" in str(exc)
    else:
        raise AssertionError("Unsupported audio format was accepted")


def test_mfa_boundary_never_claims_pronunciation_correctness() -> None:
    status = MFAService().status()

    assert status["phoneme_correctness_available"] is False
    assert status["capability"] in {"proxy_only", "phoneme_ready_not_activated", "phoneme_boundaries_only"}


def test_textgrid_parser_extracts_word_and_phone_boundaries(tmp_path) -> None:
    textgrid = tmp_path / "pronunciation.TextGrid"
    textgrid.write_text(
        '''File type = "ooTextFile"\nObject class = "TextGrid"\n\nitem [1]:\n    class = "IntervalTier"\n    name = "words"\n    intervals: size = 1\n    intervals [1]:\n        xmin = 0\n        xmax = 0.75\n        text = "practice"\nitem [2]:\n    class = "IntervalTier"\n    name = "phones"\n    intervals: size = 2\n    intervals [1]:\n        xmin = 0\n        xmax = 0.3\n        text = "P"\n    intervals [2]:\n        xmin = 0.3\n        xmax = 0.75\n        text = "R"\n''',
        encoding="utf-8",
    )

    evidence = MFAService._alignment_evidence(MFAService.parse_textgrid(textgrid))

    assert evidence["method"] == "montreal_forced_aligner"
    assert evidence["words"] == [{"label": "practice", "start": 0.0, "end": 0.75, "tier": "words"}]
    assert len(evidence["phonemes"]) == 2
    assert evidence["phoneme_correctness_available"] is False


def test_mfa_explicit_timeout_is_enforced(monkeypatch) -> None:
    service = MFAService()
    monkeypatch.setattr(service, "_command", lambda arguments: ["mfa", *arguments])

    def timed_out(*_args, **kwargs):
        assert kwargs["timeout"] == 7
        raise subprocess.TimeoutExpired(cmd="mfa", timeout=7)

    monkeypatch.setattr(subprocess, "run", timed_out)

    try:
        service._run(["align"], timeout=7)
    except MFAAlignmentTimeout as exc:
        assert "configured execution timeout" in str(exc)
    else:
        raise AssertionError("MFA timeout was not converted to the bounded alignment error")
