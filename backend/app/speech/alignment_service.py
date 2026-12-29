"""Deterministic reference/transcript word alignment for speaking practice."""

from __future__ import annotations

from difflib import SequenceMatcher
import re


_TOKEN_PATTERN = re.compile(r"[a-z0-9]+(?:['-][a-z0-9]+)*", re.IGNORECASE)

# These are orthographic variants, not pronunciation equivalents.  They are
# accepted only so a British/American spelling choice is not reported as an
# omitted or substituted word.  The audio evidence still cannot establish how
# either spelling was pronounced.
_ORTHOGRAPHIC_VARIANTS = {
    "colour": "color",
    "colours": "colors",
    "centre": "center",
    "centres": "centers",
    "organise": "organize",
    "organised": "organized",
    "organises": "organizes",
    "organising": "organizing",
    "recognise": "recognize",
    "recognised": "recognized",
    "recognises": "recognizes",
    "recognising": "recognizing",
    "travelling": "traveling",
    "travelled": "traveled",
    "learnt": "learned",
    "programme": "program",
    "programmes": "programs",
    "metre": "meter",
    "metres": "meters",
    "litre": "liter",
    "litres": "liters",
    "defence": "defense",
    "offence": "offense",
    "licence": "license",
    "practise": "practice",
}


def normalize_words(text: str) -> list[str]:
    """Return lowercase word tokens while preserving contractions and hyphens."""

    return [token.group(0).lower() for token in _TOKEN_PATTERN.finditer(text)]


def canonical_word(word: str) -> str:
    """Return the comparison form used for transcript alignment."""

    lowered = word.lower()
    return _ORTHOGRAPHIC_VARIANTS.get(lowered, lowered)


def _token_spans(text: str) -> list[dict[str, object]]:
    return [
        {
            "word": token.group(0).lower(),
            "surface": token.group(0),
            "canonical": canonical_word(token.group(0)),
            "start": token.start(),
            "end": token.end(),
        }
        for token in _TOKEN_PATTERN.finditer(text)
    ]


def _timing(timings: list[dict[str, object]], index: int) -> tuple[float | None, float | None]:
    if index >= len(timings):
        return None, None
    item = timings[index]
    start = item.get("start")
    end = item.get("end")
    if isinstance(start, (int, float)) and isinstance(end, (int, float)) and end >= start >= 0:
        return float(start), float(end)
    return None, None


def _word_entry(
    reference: list[dict[str, object]],
    actual: list[dict[str, object]],
    ref_index: int | None,
    actual_index: int | None,
    status: str,
    classification: str,
    timings: list[dict[str, object]],
    uncertainty: str | None = None,
    match_kind: str | None = None,
) -> dict[str, object | None]:
    ref = reference[ref_index] if ref_index is not None else None
    act = actual[actual_index] if actual_index is not None else None
    actual_start, actual_end = _timing(timings, actual_index) if actual_index is not None else (None, None)
    return {
        "reference": ref["word"] if ref else None,
        "actual": act["word"] if act else None,
        "reference_surface": ref["surface"] if ref else None,
        "actual_surface": act["surface"] if act else None,
        "id": f"reference-{ref_index}" if ref_index is not None else f"actual-{actual_index}",
        "status": status,
        "classification": classification,
        "match_kind": match_kind,
        "reference_index": ref_index,
        "actual_index": actual_index,
        "reference_start": ref["start"] if ref else None,
        "reference_end": ref["end"] if ref else None,
        "actual_start": actual_start,
        "actual_end": actual_end,
        "timestamp_available": actual_start is not None and actual_end is not None,
        "evidence_source": "word_timestamps" if actual_start is not None else "transcript_only",
        "uncertainty": uncertainty,
        # Transcript alignment can explain word presence and order only.  It
        # must never be rendered as a phoneme or pronunciation correctness
        # result, even when the transcript token matches the reference.
        "pronunciation_status": "NOT_ENOUGH_EVIDENCE",
        "pronunciation_confidence": None,
        "phonemes": [],
    }


def align_words(
    reference_text: str,
    transcript_text: str,
    word_timings: list[dict[str, object]] | None = None,
) -> list[dict[str, object | None]]:
    """Align token sequences with stable reference offsets and real timing evidence."""

    reference = _token_spans(reference_text)
    actual = _token_spans(transcript_text)
    timings = word_timings or []
    reference_words = [str(item["canonical"]) for item in reference]
    actual_words = [str(item["canonical"]) for item in actual]
    # When both sequences contain the same tokens but in a different order,
    # preserve that fact instead of allowing SequenceMatcher to hide the move
    # as one extra token plus one omitted token.
    if len(reference_words) == len(actual_words) and sorted(reference_words) == sorted(actual_words) and reference_words != actual_words:
        return [
            _word_entry(
                reference,
                actual,
                index,
                index,
                "match" if reference_words[index] == actual_words[index] else "mismatch",
                "matched" if reference_words[index] == actual_words[index] else "out_of_order",
                timings,
                None if reference_words[index] == actual_words[index] else "Reference and transcript tokens are present but occur in a different order; this is not a pronunciation diagnosis.",
                "exact" if reference_words[index] == actual_words[index] else "out_of_order",
            )
            for index in range(len(reference_words))
        ]

    matcher = SequenceMatcher(a=reference_words, b=actual_words, autojunk=False)
    opcodes = matcher.get_opcodes()
    equal_blocks = [(ref_start, ref_end, actual_start, actual_end) for tag, ref_start, ref_end, actual_start, actual_end in opcodes if tag == "equal"]
    partial_block = equal_blocks[0] if len(equal_blocks) == 1 and equal_blocks[0][3] - equal_blocks[0][2] == len(actual_words) and actual_words else None
    aligned: list[dict[str, object | None]] = []

    for tag, ref_start, ref_end, actual_start, actual_end in opcodes:
        if tag == "equal":
            aligned.extend(
                _word_entry(
                    reference,
                    actual,
                    index,
                    actual_start + offset,
                    "match",
                    "matched",
                    timings,
                    match_kind="accepted_variant" if reference[index]["word"] != actual[actual_start + offset]["word"] else "exact",
                )
                for offset, index in enumerate(range(ref_start, ref_end))
            )
        elif tag == "replace":
            shared_count = min(ref_end - ref_start, actual_end - actual_start)
            is_reordered_block = (
                ref_end - ref_start == actual_end - actual_start
                and sorted(reference_words[ref_start:ref_end]) == sorted(actual_words[actual_start:actual_end])
                and reference_words[ref_start:ref_end] != actual_words[actual_start:actual_end]
            )
            aligned.extend(
                _word_entry(
                    reference,
                    actual,
                    ref_start + offset,
                    actual_start + offset,
                    "mismatch",
                    "out_of_order" if is_reordered_block else "substituted",
                    timings,
                    "Transcript tokens are present but occur in a different order; this is not a pronunciation diagnosis."
                    if is_reordered_block
                    else "Transcript token differs from the reference; this is not a pronunciation diagnosis.",
                    match_kind="out_of_order" if is_reordered_block else "substitution",
                )
                for offset in range(shared_count)
            )
            aligned.extend(
                _word_entry(reference, actual, index, None, "missing", "skipped", timings, "The reference token was not present in the recognized transcript.")
                for index in range(ref_start + shared_count, ref_end)
            )
            aligned.extend(
                _word_entry(reference, actual, None, index, "unexpected", "repeated" if actual_words[index] in actual_words[:index] else "unexpected", timings, "The recognized token is not aligned to this reference position.", match_kind="repeated" if actual_words[index] in actual_words[:index] else "extra")
                for index in range(actual_start + shared_count, actual_end)
            )
        elif tag == "delete":
            classification = "unattempted" if partial_block and (ref_end <= partial_block[0] or ref_start >= partial_block[1]) else "skipped"
            status = "unattempted" if classification == "unattempted" else "missing"
            uncertainty = "This reference span was outside the selected recording segment." if classification == "unattempted" else "The reference token was not present in the recognized transcript."
            aligned.extend(_word_entry(reference, actual, index, None, status, classification, timings, uncertainty) for index in range(ref_start, ref_end))
        elif tag == "insert":
            aligned.extend(
                _word_entry(reference, actual, None, index, "unexpected", "repeated" if actual_words[index] in actual_words[:index] else "unexpected", timings, "The recognized token is not aligned to this reference position.", match_kind="repeated" if actual_words[index] in actual_words[:index] else "extra")
                for index in range(actual_start, actual_end)
            )

    return aligned


def calculate_alignment_score(aligned_words: list[dict[str, str | None]], reference_text: str) -> float:
    """Score correctly recognized reference words as a percentage of the reference."""

    reference_count = len(normalize_words(reference_text))
    if reference_count == 0:
        return 0.0
    matches = sum(1 for word in aligned_words if word.get("status") == "match")
    return round(min(100.0, matches / reference_count * 100), 1)

