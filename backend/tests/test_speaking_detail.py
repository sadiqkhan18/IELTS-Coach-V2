from app.services.speaking_detail_service import detect_filler_events, detect_fillers, detect_grammar_findings, vocabulary_analysis


def test_speaking_detail_extractors_use_transcript_evidence() -> None:
    transcript = "Um, I has a useful skill and, you know, people is learning every day."

    fillers = detect_fillers(transcript)
    grammar = detect_grammar_findings(transcript)
    vocabulary = vocabulary_analysis(transcript)

    assert fillers == ["Um", "you know"]
    assert {item["evidence"].lower() for item in grammar} == {"i has", "people is"}
    assert vocabulary["word_count"] > 0
    assert vocabulary["status"] == "rule_based_evidence"


def test_filler_events_keep_transcript_evidence_and_optional_timestamps() -> None:
    events = detect_filler_events("Um, I think, uh, practice helps.", [
        {"word": "Um", "start": 0.0, "end": 0.2},
        {"word": "I", "start": 0.3, "end": 0.4},
    ])

    assert [event["word"] for event in events] == ["Um", "uh"]
    assert events[0]["start"] == 0.0
    assert "start" not in events[1]
