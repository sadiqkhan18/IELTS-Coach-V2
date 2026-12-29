"""Unit coverage for bounded AI Tutor behavior."""

from types import SimpleNamespace

from app.services.tutor_service import TOOL_REGISTRY, TutorService, _compact_answer, _conversation_corrections, _select_tools, generate_quiz, serialize_message


def test_tutor_tool_selection_is_bounded_and_context_oriented() -> None:
    tools = _select_tools("Review my grammar mistakes and study plan")

    assert len(tools) <= 4
    assert "get_recurring_mistakes" in tools
    assert "get_study_plan" in tools
    assert all("user_id" not in tool for tool in tools)


def test_allowlisted_tool_registry_contains_requested_read_and_proposal_tools() -> None:
    required = {
        "get_student_profile", "get_student_progress", "get_recent_assessments",
        "get_recurring_mistakes", "get_vocabulary_list", "get_grammar_weaknesses",
        "retrieve_ielts_knowledge", "generate_grammar_quiz", "generate_vocabulary_quiz",
        "recommend_speaking_activity", "recommend_reading_activity",
        "recommend_listening_activity", "recommend_writing_activity",
        "get_study_plan", "propose_study_plan_update", "propose_activity_assignment",
        "propose_vocabulary_save",
    }

    assert required.issubset(TOOL_REGISTRY)


def test_generated_quiz_does_not_expose_answer_key_to_student() -> None:
    quiz = generate_quiz("grammar")

    assert len(quiz["questions"]) == 3
    assert "answer" not in quiz["questions"][0]
    assert quiz["answer_key"]["q1"]


def test_fallback_acknowledges_missing_stored_mistakes() -> None:
    response = TutorService._fallback("Explain my grammar mistakes", {"get_recurring_mistakes": []}, [])

    assert "do not have a stored grammar mistake" in response
    assert "invent" in response


def test_serialized_quiz_removes_private_answer_material() -> None:
    message = SimpleNamespace(
        id=4,
        role="assistant",
        content="Quiz",
        tool_names=["generate_grammar_quiz"],
        sources=[],
        actions=[],
        quiz={"title": "Grammar", "questions": [], "answer_key": {"q1": "a"}, "explanations": {"q1": "because"}},
        created_at=SimpleNamespace(isoformat=lambda: "2026-01-01T00:00:00+00:00"),
    )

    serialized = serialize_message(message)

    assert serialized.quiz == {"title": "Grammar", "questions": []}


def test_greeting_uses_lightweight_natural_conversation_path() -> None:
    result = TutorService().reply(None, SimpleNamespace(full_name="Sadiq Khan"), "Hi", True, False)

    assert result["content"] == "Hi, Sadiq! How are you today?"
    assert result["tool_names"] == []
    assert result["source"] == "lightweight_conversation"


def test_supported_conversation_correction_has_valid_source_span_and_urdu() -> None:
    corrections = _conversation_corrections("How is you today?")

    assert len(corrections) == 1
    correction = corrections[0]
    assert "are" in correction["suggestion"].lower()
    assert "اس" in correction["explanation_urdu"]
    assert "How is you today?"[correction["start"] : correction["end"]] == correction["original"]


def test_english_teacher_patterns_cover_common_learner_sentences() -> None:
    examples = {
        "I was today fine.": "I was fine today",
        "Yesterday I go to university.": "Yesterday I went to university",
        "She don't like reading books.": "She doesn’t like reading books",
        "I want improve my English.": "I want to improve my English",
        "I am agree with you.": "I agree with you",
    }

    for sentence, expected in examples.items():
        corrections = _conversation_corrections(sentence)
        assert corrections
        assert corrections[0]["suggestion"] == expected
        assert corrections[0]["source"] == "confirmed_text_pattern"
        assert corrections[0]["natural_alternative"] == expected
        assert corrections[0]["roman_urdu_explanation"]


def test_multiple_errors_are_corrected_without_grading_roman_urdu() -> None:
    corrections = _conversation_corrections("Yesterday I go to university. She don't like reading books.")

    assert len(corrections) == 2
    assert corrections[0]["suggestion"] == "Yesterday I went to university"
    assert corrections[1]["suggestion"] == "She doesn’t like reading books"
    assert _conversation_corrections("Mujhe English practice karni hai") == []


def test_common_english_teacher_correction_does_not_call_provider(monkeypatch) -> None:
    def fail_provider(**_kwargs):
        raise AssertionError("supported sentence corrections should not call the model")

    monkeypatch.setattr("app.services.tutor_service.get_model_provider", fail_provider)
    result = TutorService().reply(
        None,
        SimpleNamespace(full_name="English Learner"),
        "I want improve my English.",
        personalization_enabled=True,
        cloud_consent=False,
    )

    assert result["source"] == "rule_based_grammar"
    assert result["mode"] == "english_teacher"
    assert result["corrections"][0]["suggestion"] == "I want to improve my English"


def test_ordinary_provider_reply_is_compact_and_asks_at_most_one_question(monkeypatch) -> None:
    captured: dict[str, object] = {}

    class FakeProvider:
        provider_name = "groq"
        model = "openai/gpt-oss-20b"

    def fake_generate(_provider, prompt, system_prompt, max_completion_tokens):
        captured.update(prompt=prompt, system_prompt=system_prompt, max_completion_tokens=max_completion_tokens)
        return {"answer": "Here is a useful strategy. Practise one skill at a time. Keep an error log. Would you like a speaking example?", "follow_up_question": "Would you like a writing example?", "corrections": []}, FakeProvider(), False

    monkeypatch.setattr("app.services.tutor_service.get_model_provider", lambda **_kwargs: FakeProvider())
    monkeypatch.setattr("app.services.tutor_service.generate_json_with_fallback", fake_generate)
    result = TutorService().reply(None, SimpleNamespace(full_name="English Learner"), "What is a good IELTS strategy?", False)

    assert len(result["content"].split()) <= 60
    assert result["content"].count("?") <= 1
    assert captured["max_completion_tokens"] == 320
    assert "2–4 short sentences" in captured["system_prompt"]


def test_correct_sentence_does_not_receive_an_invented_correction(monkeypatch) -> None:
    class FakeProvider:
        provider_name = "ollama"
        model = "qwen3:4b"

    monkeypatch.setattr("app.services.tutor_service.get_model_provider", lambda **_kwargs: FakeProvider())
    monkeypatch.setattr(
        "app.services.tutor_service.generate_json_with_fallback",
        lambda *_args, **_kwargs: ({"answer": "That sentence is correct.", "corrections": []}, FakeProvider(), False),
    )
    result = TutorService().reply(None, SimpleNamespace(full_name="English Learner"), "I agree with you.", False)

    assert result["corrections"] == []
    assert result["content"] == "That sentence is correct."


def test_answer_normalizer_removes_repeated_sentences_and_headings() -> None:
    answer = "### Answer\nPractise daily. Practise daily. Use short tasks. Track mistakes. Ask for feedback. Extra sentence."

    assert _compact_answer(answer) == "Practise daily. Use short tasks. Track mistakes. Ask for feedback."


def test_answer_normalizer_removes_unnecessary_no_correction_disclaimer() -> None:
    assert _compact_answer("Great to hear! ' No corrections needed here.") == "Great to hear!"


def test_supported_spelling_and_subject_verb_corrections_are_evidence_based() -> None:
    spelling = _conversation_corrections("politcs")
    subject_verb = _conversation_corrections("I goes to university every day.")

    assert spelling[0]["category"] == "spelling"
    assert spelling[0]["original"] == "politcs"
    assert spelling[0]["suggestion"] == "politics"
    assert subject_verb[0]["suggestion"] == "I go"
    assert _conversation_corrections("I go to university every day.") == []


def test_short_correction_turn_also_returns_a_natural_reply_without_provider(monkeypatch) -> None:
    monkeypatch.setattr("app.services.tutor_service.get_model_provider", lambda **_kwargs: (_ for _ in ()).throw(AssertionError("provider should not be called")))

    result = TutorService().reply(None, SimpleNamespace(full_name="English Learner"), "i was today fine", True)

    assert result["content"] == "Glad to hear that! What did you do today?"
    assert result["corrections"][0]["suggestion"] == "I was fine today"


def test_provider_reply_exposes_bounded_stage_timings(monkeypatch) -> None:
    class FakeProvider:
        provider_name = "groq"
        model = "openai/gpt-oss-20b"

    monkeypatch.setattr("app.services.tutor_service.get_model_provider", lambda **_kwargs: FakeProvider())
    monkeypatch.setattr(
        "app.services.tutor_service.generate_json_with_fallback",
        lambda *_args, **_kwargs: ({"answer": "Try one short practice task today.", "corrections": []}, FakeProvider(), False),
    )

    result = TutorService().reply(None, SimpleNamespace(full_name="English Learner"), "What should I practise today?", False)

    assert result["timings_ms"]["provider"] >= 0
    assert result["timings_ms"]["ttfr"] == result["timings_ms"]["provider"]
    assert result["timings_ms"]["total"] >= result["timings_ms"]["provider"]
