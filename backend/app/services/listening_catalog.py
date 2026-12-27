"""Reviewed, original Phase 04 Listening catalog.

The catalog is data-first so another reviewed test can be added without a
frontend change.  Scripts and answer keys stay in the backend; the API only
returns scripts after grading or through the explicitly labelled browser-TTS
practice fallback.
"""

from __future__ import annotations

from typing import Any

SUPPORTED_LISTENING_TYPES = (
    "multiple_choice",
    "multiple_answer",
    "form_completion",
    "note_completion",
    "sentence_completion",
    "summary_completion",
    "table_completion",
    "matching_information",
    "short_answer",
)


def _question(
    number: int,
    question_type: str,
    prompt: str,
    answer: str | list[str],
    evidence: str,
    explanation: str,
    *,
    options: list[str] | None = None,
    accepted_answers: list[str] | None = None,
    word_limit: int | None = None,
) -> dict[str, Any]:
    return {
        "number": number,
        "question_type": question_type,
        "prompt": prompt,
        "options": options or [],
        "answer": answer,
        "accepted_answers": accepted_answers or [],
        "word_limit": word_limit,
        "evidence": evidence,
        "explanation": explanation,
    }


def _section(test_id: str, number: int, title: str, context: str, facts: list[dict[str, Any]]) -> dict[str, Any]:
    script = f"{context} " + " ".join(f["evidence"] for f in facts)
    return {
        "id": f"{test_id}-section-{number}",
        "section_number": number,
        "title": title,
        "speaker_context": context.split(".", 1)[0],
        "script": script,
        "audio_available": False,
        "audio_source": "browser_speech_synthesis_fallback",
        "audio_license": "Original text; browser-generated synthetic voice; no human recording claimed.",
        "questions": [
            {**fact, "id": f"{test_id}-s{number}-q{fact['number']:02d}"}
            for fact in facts
        ],
    }


def _test(test_id: str, title: str, difficulty: str, sections: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "id": test_id,
        "title": title,
        "difficulty": difficulty,
        "duration_minutes": 30,
        "total_questions": 40,
        "availability": "browser_tts_practice",
        "audio_available": False,
        "audio_note": "No pre-rendered audio asset is configured. Browser speech is available and visibly labelled synthetic; strict server audio protection is unavailable.",
        "sections": sections,
    }


def _common_facts(values: list[str], topic: str) -> list[dict[str, Any]]:
    a, b, c, d, e, f, g, h, i, j = values
    return [
        _question(1, "multiple_choice", f"What is the main purpose of the {topic} discussion?", a, f"The coordinator explains that the main purpose is {a.lower()}.", "This is the stated purpose at the start of the conversation.", options=[a, b, c]),
        _question(2, "multiple_answer", "Which TWO details does the speaker confirm?", [b, c], f"The confirmed details are {b.lower()} and {c.lower()}.", "Both details are confirmed; the remaining option is a distractor.", options=[b, c, d]),
        _question(3, "form_completion", "Write the contact name.", d, f"The contact person is {d}.", "The name is stated directly.", accepted_answers=[d, d.replace(" ", "")], word_limit=3),
        _question(4, "note_completion", "Complete the note: opening time — ____.", e, f"The service begins at {e}.", "The time belongs in the opening-time note.", accepted_answers=[e], word_limit=2),
        _question(5, "sentence_completion", "The booking must be confirmed by ____.", f, f"The booking must be confirmed by {f}.", "The deadline is given in the final instruction.", accepted_answers=[f], word_limit=3),
        _question(6, "summary_completion", "Complete the summary: the first stage focuses on ____.", g, f"The first stage focuses on {g.lower()}.", "This phrase summarises the first stage.", accepted_answers=[g], word_limit=4),
        _question(7, "table_completion", "Complete the table: recommended location — ____.", h, f"The recommended location is {h}.", "The table entry is the location recommended by the speaker.", accepted_answers=[h], word_limit=3),
        _question(8, "matching_information", "Which option is matched with the afternoon activity?", i, f"The afternoon activity is matched with {i}.", "The speaker pairs the activity and option explicitly.", options=[i, j, a]),
        _question(9, "short_answer", "What item should the listener bring?", j, f"Listeners should bring {j}.", "The item is repeated in the practical advice.", accepted_answers=[j], word_limit=3),
        _question(10, "form_completion", "Write the reference code.", f"LC-{values.index(a) + 24}", f"The reference code is LC-{values.index(a) + 24}.", "The code is read out at the end.", accepted_answers=[f"LC-{values.index(a) + 24}", f"lc-{values.index(a) + 24}"], word_limit=1),
    ]


def _make_test(test_id: str, title: str, difficulty: str, topic_words: list[list[str]], contexts: list[tuple[str, str]]) -> dict[str, Any]:
    sections = [_section(test_id, index, title_text, context, _common_facts(words, title_text)) for index, (title_text, context), words in zip(range(1, 5), contexts, topic_words)]
    return _test(test_id, title, difficulty, sections)


LISTENING_TESTS = (
    _make_test(
        "listening-complete-01",
        "Neighbourhood services and study plans",
        "foundation",
        [
            ["arrange a neighbourhood hall booking", "Tuesday evening", "a projector", "Maya Chen", "08:30", "Friday", "checking availability", "Riverside Hall", "the afternoon slot", "a photo ID"],
            ["explain the new bus interchange", "route 14", "the north entrance", "Daniel Ortiz", "06:45", "Monday", "finding the ticket machines", "Central Square", "the visitor map", "a reusable card"],
            ["plan a student research workshop", "a short methods course", "the consent form", "Dr Helen Shah", "09:15", "Wednesday", "defining the sample", "Room 3.12", "the afternoon group", "a notebook"],
            ["describe coastal monitoring", "shoreline change", "tide gauges", "Professor Lee", "10:00", "next month", "recording the baseline", "the western inlet", "the field team", "waterproof boots"],
        ],
        [("Community hall booking", "A caller is speaking with a neighbourhood coordinator about a practical booking."), ("Bus interchange briefing", "A transport officer gives a public-information talk about a new interchange."), ("Research workshop", "Two students discuss arrangements for an educational methods workshop."), ("Coastal monitoring lecture", "A lecturer introduces an academic project about shoreline measurement.")],
    ),
    _make_test(
        "listening-complete-02",
        "Travel arrangements and campus support",
        "intermediate",
        [
            ["organise a rail journey", "the early service", "the platform change", "Owen Blake", "07:20", "Sunday", "checking the connection", "Westgate Station", "the return ticket", "a passport"],
            ["introduce a museum visit", "the local history gallery", "the education desk", "Nadia Karim", "11:30", "Saturday", "following the audio trail", "Market Street", "the family entrance", "a pencil"],
            ["solve a placement timetable", "the observation week", "the supervisor form", "Ms Priya Nair", "13:00", "Thursday", "comparing the schedules", "the training office", "the final seminar", "a laptop"],
            ["explain renewable energy storage", "seasonal demand", "battery capacity", "Dr Marcus Hill", "14:10", "next term", "measuring the peak load", "the northern grid", "the storage model", "a calculator"],
        ],
        [("Rail journey", "A traveller asks a rail adviser about an upcoming journey and return arrangements."), ("Museum orientation", "A guide gives visitors a short orientation to a city museum."), ("Teaching placement", "A trainee and a coordinator compare an education placement timetable."), ("Energy storage lecture", "An academic speaker explains a research model for renewable energy storage.")],
    ),
    _make_test(
        "listening-complete-03",
        "Workplace training and public research",
        "advanced",
        [
            ["book workplace safety training", "the refresher session", "protective glasses", "Rosa Alvarez", "15:30", "Tuesday", "reporting a hazard", "Unit B", "the practical demonstration", "closed shoes"],
            ["explain a public garden project", "the water-saving plan", "the tool store", "Elliot Green", "08:00", "Friday", "mapping the planting beds", "Orchard Lane", "the volunteer briefing", "a sun hat"],
            ["prepare a technology seminar", "the prototype review", "the testing checklist", "Professor Anika Rao", "16:45", "Monday", "comparing user feedback", "Lab 5", "the design team", "a charger"],
            ["present a river-quality study", "nutrient levels", "sampling bottles", "Dr Samuel Brooks", "09:40", "next quarter", "checking the control site", "the eastern tributary", "the lab report", "a field notebook"],
        ],
        [("Safety training", "A workplace manager and an employee arrange a practical safety refresher."), ("Public garden project", "A project officer explains a community garden plan to volunteers."), ("Prototype seminar", "A student and an academic prepare an educational technology seminar."), ("River-quality lecture", "A researcher presents findings from an environmental monitoring study.")],
    ),
)


def validate_listening_catalog(tests: tuple[dict[str, Any], ...] = LISTENING_TESTS) -> None:
    test_ids: set[str] = set()
    question_ids: set[str] = set()
    for test in tests:
        if test["id"] in test_ids:
            raise ValueError(f"Duplicate listening test id: {test['id']}")
        test_ids.add(test["id"])
        if len(test["sections"]) != 4 or sum(len(section["questions"]) for section in test["sections"]) != 40:
            raise ValueError(f"Listening test is not 4 x 10: {test['id']}")
        for section in test["sections"]:
            script = section["script"].lower()
            for question in section["questions"]:
                if question["id"] in question_ids:
                    raise ValueError(f"Duplicate listening question id: {question['id']}")
                question_ids.add(question["id"])
                if question["question_type"] not in SUPPORTED_LISTENING_TYPES:
                    raise ValueError(f"Unsupported listening question type: {question['question_type']}")
                answers = question["answer"] if isinstance(question["answer"], list) else [question["answer"]]
                if not answers or any(not str(answer).strip() for answer in answers):
                    raise ValueError(f"Missing answer: {question['id']}")
                if question["question_type"] in {"multiple_choice", "multiple_answer", "matching_information"} and any(answer not in question["options"] for answer in answers):
                    raise ValueError(f"Answer is not an option: {question['id']}")
                if not all(str(answer).lower() in script for answer in answers):
                    raise ValueError(f"Answer evidence is not in script: {question['id']}")


validate_listening_catalog()


def get_listening_test(test_id: str) -> dict[str, Any] | None:
    return next((test for test in LISTENING_TESTS if test["id"] == test_id), None)


def get_listening_question(test_id: str, question_id: str) -> dict[str, Any] | None:
    test = get_listening_test(test_id)
    if not test:
        return None
    return next((question for section in test["sections"] for question in section["questions"] if question["id"] == question_id), None)


def get_listening_section(test_id: str, section_id: str) -> dict[str, Any] | None:
    test = get_listening_test(test_id)
    if not test:
        return None
    return next((section for section in test["sections"] if section["id"] == section_id), None)
