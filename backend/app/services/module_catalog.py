"""Static Phase 8 speaking and listening content.

The catalog is deliberately local and deterministic. Audio assets are not
downloaded; listening playback can use browser speech synthesis or configured
local Piper in a future asset-backed workflow.
"""

from typing import TypedDict


class ListeningQuestion(TypedDict):
    id: str
    prompt: str
    options: list[str]
    answer: str
    explanation: str


class ListeningModule(TypedDict):
    id: str
    title: str
    accent: str
    duration_minutes: int
    script: str
    questions: list[ListeningQuestion]


SPEAKING_PARTS = (
    {
        "part": 1,
        "title": "Introduction and interview",
        "preparation_seconds": 0,
        "response_seconds": 30,
        "questions": [
            "What do you usually do when you have free time?",
            "Do you prefer spending your free time alone or with other people? Why?",
            "Has the way you spend your free time changed recently?",
        ],
        "cue_card": None,
        "cue_cards": [],
        "bullet_points": [],
    },
    {
        "part": 2,
        "title": "Individual long turn",
        "preparation_seconds": 60,
        "response_seconds": 120,
        "questions": [],
        "cue_card": "Describe a useful skill you learned outside school or work.",
        "cue_cards": [
            "Describe a useful skill you learned outside school or work.",
            "Describe a memorable place you have visited.",
            "Describe a person who has influenced one of your decisions.",
        ],
        "bullet_points": ["what the skill is", "when you learned it", "how you learned it", "why it has been useful"],
    },
    {
        "part": 3,
        "title": "Two-way discussion",
        "preparation_seconds": 15,
        "response_seconds": 60,
        "questions": [
            "Why do some people continue learning new skills throughout their lives?",
            "Should employers help workers develop skills that are not directly related to their jobs?",
            "How might technology change the skills people need in the future?",
        ],
        "cue_card": None,
        "cue_cards": [],
        "bullet_points": [],
    },
)


LISTENING_MODULES: tuple[ListeningModule, ...] = (
    {
        "id": "library-membership",
        "title": "Library membership enquiry",
        "accent": "International English",
        "duration_minutes": 8,
        "script": "The city library is open from eight thirty in the morning until seven in the evening on weekdays. A student membership costs twelve pounds per year. Members can borrow up to six books for three weeks. The library is next to the community centre on Park Road.",
        "questions": [
            {"id": "opening", "prompt": "What time does the library open on weekdays?", "options": ["8:00", "8:30", "9:00"], "answer": "8:30", "explanation": "The speaker says the library opens at eight thirty."},
            {"id": "cost", "prompt": "How much is a student membership?", "options": ["£10", "£12", "£20"], "answer": "£12", "explanation": "The annual student membership costs twelve pounds."},
            {"id": "books", "prompt": "How many books can members borrow?", "options": ["4", "6", "8"], "answer": "6", "explanation": "Members can borrow up to six books."},
            {"id": "location", "prompt": "Where is the library?", "options": ["On Park Road", "Near the station", "Inside the college"], "answer": "On Park Road", "explanation": "The library is next to the community centre on Park Road."},
        ],
    },
    {
        "id": "campus-orientation",
        "title": "Campus orientation talk",
        "accent": "British English",
        "duration_minutes": 8,
        "script": "Welcome to the college campus. The student services office is in the main building, opposite the reception desk. The science block is a five-minute walk along the central path. The language centre is open until half past six on Tuesdays and Thursdays. Please collect your access card from the security office before your first class.",
        "questions": [
            {"id": "services", "prompt": "Where is the student services office?", "options": ["Near the library", "Opposite reception", "In the science block"], "answer": "Opposite reception", "explanation": "The office is in the main building, opposite the reception desk."},
            {"id": "science", "prompt": "How long does it take to walk to the science block?", "options": ["Five minutes", "Ten minutes", "Fifteen minutes"], "answer": "Five minutes", "explanation": "The speaker says it is a five-minute walk."},
            {"id": "language", "prompt": "When is the language centre open until half past six?", "options": ["Mondays and Fridays", "Tuesdays and Thursdays", "Every weekday"], "answer": "Tuesdays and Thursdays", "explanation": "The language centre stays open late on Tuesdays and Thursdays."},
            {"id": "card", "prompt": "Where should students collect their access card?", "options": ["The security office", "The main library", "Student services"], "answer": "The security office", "explanation": "The access card is collected from the security office."},
        ],
    },
)

LISTENING_MOCK_ID = "listening-pilot-v1"
LISTENING_MOCK_DURATION_MINUTES = 20


def get_listening_module(module_id: str) -> ListeningModule | None:
    return next((module for module in LISTENING_MODULES if module["id"] == module_id), None)


def estimated_listening_band(percentage: float) -> float:
    return listening_band_from_raw(round(max(0.0, min(100.0, percentage)) * 40 / 100))


def listening_band_from_raw(correct_answers: int) -> float:
    """Average IELTS guidance for a complete 40-item Listening mock."""
    raw = max(0, min(40, int(correct_answers)))
    for minimum, band in ((39, 9.0), (37, 8.5), (35, 8.0), (32, 7.5), (30, 7.0), (26, 6.5), (23, 6.0), (18, 5.5), (16, 5.0), (13, 4.5), (10, 4.0), (8, 3.5), (6, 3.0), (4, 2.5), (3, 2.0), (2, 1.5), (1, 1.0)):
        if raw >= minimum:
            return band
    return 0.0
