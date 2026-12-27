from app.services.phoneme_academy import LESSONS, curriculum, get_lesson, validate_catalogue


def test_curriculum_has_complete_unique_44_sound_inventory() -> None:
    validate_catalogue()
    assert len(LESSONS) == 44
    assert len({lesson["id"] for lesson in LESSONS}) == 44
    assert {lesson["category"] for lesson in LESSONS} == {"consonant", "short_vowel", "long_vowel", "diphthong"}


def test_lessons_have_original_content_and_five_valid_quiz_questions() -> None:
    assert len(curriculum()) == 44
    for lesson in LESSONS:
        assert len(lesson["example_words"]) >= 5
        assert len(lesson["practice_sentences"]) >= 3
        assert len(lesson["quiz"]) == 5
        for question in lesson["quiz"]:
            assert len(question["options"]) >= 4
            assert question["answer"] in question["options"]
            assert question["explanation"]


def test_lesson_lookup_is_stable() -> None:
    assert get_lesson("th-voiceless")["symbol"] == "θ"
    assert get_lesson("not-a-phoneme") is None
