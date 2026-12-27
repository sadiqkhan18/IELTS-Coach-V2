"""Original, deterministic phoneme lessons for the Phase 05 learning workflow.

The teaching inventory is the conventional British English 44-sound classroom
inventory.  IPA teaching symbols deliberately remain separate from any speech
model or forced-alignment identifiers; this service does not score recordings.
"""

from __future__ import annotations

from typing import Any


_SOUNDS: list[tuple[str, str, str, list[str], str | None]] = [
    ("p", "consonant", "voiceless plosive", ["pen", "paper", "happy", "open", "map"], "b"),
    ("b", "consonant", "voiced plosive", ["book", "baby", "table", "ribbon", "cab"], "p"),
    ("t", "consonant", "voiceless plosive", ["tea", "time", "water", "little", "cat"], "d"),
    ("d", "consonant", "voiced plosive", ["day", "door", "study", "garden", "bed"], "t"),
    ("k", "consonant", "voiceless plosive", ["key", "school", "across", "ticket", "book"], "g"),
    ("g", "consonant", "voiced plosive", ["go", "green", "begin", "again", "bag"], "k"),
    ("f", "consonant", "voiceless fricative", ["fine", "coffee", "often", "safe", "leaf"], "v"),
    ("v", "consonant", "voiced fricative", ["very", "seven", "travel", "leave", "save"], "f"),
    ("θ", "consonant", "voiceless dental fricative", ["think", "thin", "thick", "three", "path"], "ð"),
    ("ð", "consonant", "voiced dental fricative", ["this", "that", "mother", "weather", "breathe"], "θ"),
    ("s", "consonant", "voiceless sibilant", ["see", "city", "lesson", "outside", "bus"], "z"),
    ("z", "consonant", "voiced sibilant", ["zoo", "zero", "busy", "easy", "please"], "s"),
    ("ʃ", "consonant", "voiceless postalveolar fricative", ["she", "shop", "nation", "special", "fish"], "ʒ"),
    ("ʒ", "consonant", "voiced postalveolar fricative", ["vision", "measure", "usual", "garage", "beige"], "ʃ"),
    ("h", "consonant", "voiceless glottal fricative", ["house", "help", "ahead", "perhaps", "high"], None),
    ("tʃ", "consonant", "voiceless affricate", ["chair", "teacher", "nature", "watch", "picture"], "dʒ"),
    ("dʒ", "consonant", "voiced affricate", ["job", "jungle", "engine", "bridge", "age"], "tʃ"),
    ("m", "consonant", "bilabial nasal", ["me", "summer", "memory", "family", "room"], "n"),
    ("n", "consonant", "alveolar nasal", ["name", "dinner", "sunny", "under", "rain"], "m"),
    ("ŋ", "consonant", "velar nasal", ["sing", "long", "English", "thinking", "song"], "n"),
    ("l", "consonant", "lateral approximant", ["light", "allow", "yellow", "collect", "feel"], "r"),
    ("r", "consonant", "postalveolar approximant", ["red", "around", "correct", "very", "car"], "l"),
    ("j", "consonant", "palatal approximant", ["yes", "young", "music", "usual", "few"], "w"),
    ("w", "consonant", "labial-velar approximant", ["we", "water", "away", "always", "window"], "j"),
    ("ɪ", "short_vowel", "short front vowel", ["sit", "big", "window", "women", "little"], "iː"),
    ("e", "short_vowel", "short front vowel", ["bed", "pen", "many", "friend", "ready"], "æ"),
    ("æ", "short_vowel", "short front vowel", ["cat", "black", "answer", "family", "map"], "e"),
    ("ɒ", "short_vowel", "short back vowel", ["hot", "coffee", "watch", "problem", "lot"], "ɔː"),
    ("ʌ", "short_vowel", "short central vowel", ["cup", "love", "money", "country", "enough"], "ɑː"),
    ("ʊ", "short_vowel", "short back vowel", ["book", "good", "woman", "could", "put"], "uː"),
    ("ə", "short_vowel", "schwa", ["about", "teacher", "support", "today", "banana"], None),
    ("iː", "long_vowel", "long front vowel", ["see", "green", "people", "machine", "three"], "ɪ"),
    ("ɑː", "long_vowel", "long back vowel", ["car", "start", "father", "answer", "heart"], "ʌ"),
    ("ɔː", "long_vowel", "long back vowel", ["thought", "walk", "author", "morning", "four"], "ɒ"),
    ("uː", "long_vowel", "long back vowel", ["food", "blue", "student", "through", "room"], "ʊ"),
    ("ɜː", "long_vowel", "long central vowel", ["bird", "learn", "early", "work", "first"], None),
    ("eɪ", "diphthong", "closing front diphthong", ["day", "rain", "wait", "paper", "great"], "e"),
    ("aɪ", "diphthong", "closing front diphthong", ["my", "time", "write", "quiet", "try"], "ɪ"),
    ("ɔɪ", "diphthong", "closing diphthong", ["boy", "choice", "enjoy", "voice", "noise"], None),
    ("əʊ", "diphthong", "closing back diphthong", ["go", "home", "open", "notice", "slow"], None),
    ("aʊ", "diphthong", "closing back diphthong", ["now", "house", "out", "around", "sound"], None),
    ("ɪə", "diphthong", "centring diphthong", ["near", "idea", "serious", "career", "here"], None),
    ("eə", "diphthong", "centring diphthong", ["air", "care", "parent", "fair", "there"], None),
    ("ʊə", "diphthong", "centring diphthong", ["tour", "sure", "pure", "during", "secure"], None),
]


def _slug(symbol: str) -> str:
    return {"θ": "th-voiceless", "ð": "th-voiced", "ʃ": "sh", "ʒ": "zh", "tʃ": "ch", "dʒ": "dj", "ŋ": "ng", "ɪ": "short-i", "æ": "short-a", "ɒ": "short-o", "ʌ": "short-u", "ʊ": "short-oo", "ə": "schwa", "iː": "long-e", "ɑː": "long-a", "ɔː": "long-o", "uː": "long-oo", "ɜː": "long-er", "eɪ": "ay", "aɪ": "eye", "ɔɪ": "oy", "əʊ": "oh", "aʊ": "ow", "ɪə": "ear", "eə": "air", "ʊə": "ure"}.get(symbol, symbol)


def _category_label(category: str) -> str:
    return {"consonant": "Consonant", "short_vowel": "Short vowel", "long_vowel": "Long vowel", "diphthong": "Diphthong"}[category]


def _lesson(item: tuple[str, str, str, list[str], str | None]) -> dict[str, Any]:
    symbol, category, sound_name, words, similar = item
    lesson_id = _slug(symbol)
    example = words[0]
    contrast = similar or "a nearby sound"
    return {
        "id": lesson_id, "symbol": symbol, "category": category, "category_label": _category_label(category),
        "sound_name": sound_name, "accent": "Traditional British English classroom inventory",
        "english_explanation": f"The /{symbol}/ sound is a {sound_name}. Say the example words slowly and listen for the target sound in {example}.",
        "roman_urdu_explanation": f"/{symbol}/ ko pehle aahista bolain aur {example} mein is awaaz ko pehchanain. Lafz ko tukron mein dohra kar phir normal raftaar se bolain.",
        "spelling_patterns": [f"Common examples include the spelling seen in {words[0]} and {words[1]}.", "Spelling can change by word, so learn the sound with a real example."],
        "example_words": words, "practice_sentences": [f"The learner practises {example} clearly today.", f"Please repeat {words[1]} and listen carefully.", f"I can use the /{symbol}/ sound in a complete sentence."],
        "similar_sound": {"symbol": similar, "explanation": f"Compare /{symbol}/ with /{contrast}/. Listen for the change rather than assuming that a spelling always predicts the sound."} if similar else None,
        "common_confusion": f"Learners sometimes replace /{symbol}/ with a nearby sound or follow spelling without listening to the whole word.",
        "reference_audio_note": "Browser speech synthesis reads the example words and sentences as labelled synthetic practice audio; it is not a validated phonetic reference recording.",
        "speech_identifier": None,
        "quiz": _quiz(lesson_id, symbol, category, words, similar),
        "curriculum_version": "phase05-british-44-v1",
    }


def _quiz(lesson_id: str, symbol: str, category: str, words: list[str], similar: str | None) -> list[dict[str, Any]]:
    label = _category_label(category)
    wrong_category = "Diphthong" if category != "diphthong" else "Consonant"
    choices = [words[0], "zebra", "music", "table"]
    if words[0] in choices[1:]: choices[1] = "window"
    return [
        {"id": f"{lesson_id}-q1", "type": "identify_word", "prompt": f"Which word is a reviewed example for /{symbol}/?", "options": choices, "answer": words[0], "explanation": f"{words[0].title()} is one of the lesson examples for /{symbol}/."},
        {"id": f"{lesson_id}-q2", "type": "category", "prompt": f"Which category describes /{symbol}/ in this course?", "options": [label, wrong_category, "Sentence rhythm", "Spelling mark"], "answer": label, "explanation": f"This lesson groups /{symbol}/ as a {label.lower()} in the traditional British classroom inventory."},
        {"id": f"{lesson_id}-q3", "type": "symbol_match", "prompt": f"Which symbol is the target sound in this lesson?", "options": [f"/{symbol}/", "/x/", "/q/", "/ŋː/"], "answer": f"/{symbol}/", "explanation": f"The target teaching symbol is /{symbol}/."},
        {"id": f"{lesson_id}-q4", "type": "spelling", "prompt": f"What is the safest way to learn the spelling for /{symbol}/?", "options": [f"Learn it with examples such as {words[0]} and {words[1]}", "Assume one spelling works in every word", "Ignore the word context", "Use an unrelated symbol"], "answer": f"Learn it with examples such as {words[0]} and {words[1]}", "explanation": "English spelling is variable, so this course teaches the sound with real example words."},
        {"id": f"{lesson_id}-q5", "type": "comparison", "prompt": f"What should you do when comparing /{symbol}/ with a nearby sound?", "options": [f"Listen for the difference between /{symbol}/ and /{similar or symbol}/", "Treat both sounds as identical", "Use an official band score", "Skip the example words"], "answer": f"Listen for the difference between /{symbol}/ and /{similar or symbol}/", "explanation": "Comparison is a listening and production practice; it is not a pronunciation correctness score."},
    ]


LESSONS = tuple(_lesson(item) for item in _SOUNDS)
LESSON_BY_ID = {lesson["id"]: lesson for lesson in LESSONS}


def curriculum() -> list[dict[str, Any]]:
    return [{key: lesson[key] for key in ("id", "symbol", "category", "category_label", "sound_name", "example_words")} for lesson in LESSONS]


def get_lesson(lesson_id: str) -> dict[str, Any] | None:
    return LESSON_BY_ID.get(lesson_id)


def validate_catalogue() -> None:
    if len(LESSONS) != 44 or len({lesson["id"] for lesson in LESSONS}) != 44:
        raise ValueError("Phase 05 phoneme curriculum must contain 44 unique lessons")
    if sum(len(lesson["quiz"]) for lesson in LESSONS) < 220:
        raise ValueError("Phase 05 phoneme curriculum requires at least 220 quiz questions")
    for lesson in LESSONS:
        if len(lesson["example_words"]) < 5 or len(lesson["practice_sentences"]) < 3:
            raise ValueError(f"Incomplete lesson content: {lesson['id']}")
        for question in lesson["quiz"]:
            if len(question["options"]) < 4 or question["answer"] not in question["options"]:
                raise ValueError(f"Invalid quiz question: {question['id']}")


validate_catalogue()
