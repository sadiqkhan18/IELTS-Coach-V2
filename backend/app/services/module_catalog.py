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


def _practice_module(module_id: str, title: str, difficulty: str, topic: str, details: tuple[str, str, str, str, str, str]) -> ListeningModule:
    place, time, contact, item, extra, distractor = details
    questions = [
        {"id": f"{module_id}-purpose", "prompt": f"What is the main purpose of the {topic} conversation?", "options": [f"Arrange {topic}", f"Cancel a meeting", f"Report a lost item"], "answer": f"Arrange {topic}", "explanation": f"The speaker says the conversation is about arranging {topic}."},
        {"id": f"{module_id}-time", "prompt": "What time is mentioned for the appointment or service?", "options": [time, distractor, "18:30"], "answer": time, "explanation": f"The stated time is {time}."},
        {"id": f"{module_id}-place", "prompt": "Where should the listener go?", "options": [place, "The main reception", "The south gate"], "answer": place, "explanation": f"The location given by the speaker is {place}."},
        {"id": f"{module_id}-detail", "prompt": "Which practical detail is confirmed?", "options": [item, extra, "No preparation is needed"], "answer": item, "explanation": f"The speaker confirms that the listener should bring or use {item}."},
    ]
    script = f"This {difficulty} listening practice is about {topic}. The coordinator explains that the purpose is to arrange {topic}. The appointment or service is at {time}, and the listener should go to {place}. The contact person is {contact}. The practical instruction is to bring or use {item}. The discussion also mentions {extra}, but it is not the main instruction."
    return {"id": module_id, "title": title, "difficulty": difficulty, "accent": "International English", "duration_minutes": 5, "script": script, "questions": questions}


# Short, original practice passages are separate from the strict two-section
# pilot mock. Their scripts and keys are deterministic and reviewed together,
# while the mock keeps its existing eight-question/time-limit contract.
_PRACTICE_SPECS = (
    ("library-renewal", "Renewing a library loan", "foundation", "renew a library book", ("the help desk", "09:15", "Mina Patel", "your membership card", "the return shelf", "14:00")),
    ("library-study-room", "Booking a study room", "foundation", "book a study room", ("Room 204", "10:30", "Jon Bell", "a student number", "the quiet zone", "16:00")),
    ("bus-timetable", "Checking a bus timetable", "foundation", "check a bus timetable", ("the east stop", "07:40", "Lena Morris", "a travel card", "the weekend route", "08:20")),
    ("train-ticket", "Changing a train ticket", "foundation", "change a train ticket", ("Platform 3", "12:05", "Ava Singh", "the booking code", "the return journey", "13:05")),
    ("hotel-checkin", "Hotel check-in details", "foundation", "arrange hotel check-in", ("the reception desk", "15:00", "Carlos Reed", "a passport", "the breakfast room", "17:00")),
    ("community-centre", "Community centre registration", "foundation", "register for a community class", ("the front office", "11:45", "Nora Ali", "a completed form", "the evening class", "12:45")),
    ("campus-card", "Replacing a campus card", "foundation", "replace a campus card", ("the security office", "14:20", "Peter Wong", "photo identification", "the student union", "15:20")),
    ("sports-centre", "Joining a sports centre", "foundation", "join a sports centre", ("the membership desk", "08:50", "Grace Khan", "comfortable shoes", "the swimming pool", "09:50")),
    ("doctor-appointment", "Booking a clinic appointment", "intermediate", "book a clinic appointment", ("the west clinic", "09:35", "Dr Ellis", "your health number", "the waiting room", "10:35")),
    ("museum-tour", "Organising a museum tour", "intermediate", "organise a museum tour", ("the education entrance", "13:10", "Sofia Grant", "a notebook", "the modern art wing", "14:10")),
    ("university-registration", "University registration", "intermediate", "complete university registration", ("the registry building", "10:00", "Omar Lewis", "an offer letter", "the finance office", "11:00")),
    ("student-orientation", "Student orientation", "intermediate", "attend student orientation", ("the main auditorium", "09:25", "Hana Yusuf", "an access card", "the language centre", "10:25")),
    ("workplace-induction", "Workplace induction", "intermediate", "complete workplace induction", ("Training Room B", "08:15", "Elaine Cole", "closed shoes", "the staff entrance", "09:15")),
    ("office-training", "Office software training", "intermediate", "join office software training", ("Lab 2", "16:30", "Ravi Shah", "a charger", "the practice folder", "17:30")),
    ("community-volunteers", "Community volunteer briefing", "intermediate", "join a volunteer briefing", ("the community hall", "17:45", "Beth Carter", "a name badge", "the garden gate", "18:45")),
    ("hotel-reservation", "Hotel reservation enquiry", "intermediate", "confirm a hotel reservation", ("the booking office", "11:20", "Yuki Tan", "the confirmation email", "the late checkout", "12:20")),
    ("research-seminar", "Research seminar arrangements", "advanced", "arrange a research seminar", ("Seminar Room 5", "14:40", "Dr Karim", "the presentation slides", "the methods group", "15:40")),
    ("study-group", "Study group planning", "advanced", "plan a study group", ("the graduate lounge", "18:10", "Maya Ford", "the reading list", "the online forum", "19:10")),
    ("workplace-safety", "Workplace safety refresher", "advanced", "book safety training", ("Unit C", "15:30", "Rosa Alvarez", "protective glasses", "the practical demonstration", "16:30")),
    ("public-service", "Public-service announcement", "advanced", "understand a public-service update", ("the civic centre", "07:55", "Sam Brooks", "a reference number", "the information line", "08:55")),
    ("academic-discussion", "Academic discussion meeting", "advanced", "prepare an academic discussion", ("the faculty lounge", "13:45", "Professor Rao", "the discussion notes", "the seminar chair", "14:45")),
    ("research-presentation", "Research presentation briefing", "advanced", "prepare a research presentation", ("Lecture Theatre 2", "10:50", "Dr Helen Shah", "a data chart", "the question period", "11:50")),
    ("transport-planning", "Transport planning meeting", "advanced", "review a transport plan", ("the planning office", "16:05", "Daniel Ortiz", "the route map", "the traffic survey", "17:05")),
    ("environmental-project", "Environmental project briefing", "advanced", "join an environmental project", ("the field station", "06:40", "Professor Lee", "waterproof boots", "the control site", "07:40")),
)

LISTENING_PRACTICE_MODULES: tuple[ListeningModule, ...] = tuple(_practice_module(module_id, title, difficulty, topic, details) for module_id, title, difficulty, topic, details in _PRACTICE_SPECS)

LISTENING_MOCK_ID = "listening-pilot-v1"
LISTENING_MOCK_DURATION_MINUTES = 20


def get_listening_module(module_id: str) -> ListeningModule | None:
    return next((module for module in (*LISTENING_MODULES, *LISTENING_PRACTICE_MODULES) if module["id"] == module_id), None)


def estimated_listening_band(percentage: float) -> float:
    return listening_band_from_raw(round(max(0.0, min(100.0, percentage)) * 40 / 100))


def listening_band_from_raw(correct_answers: int) -> float:
    """Average IELTS guidance for a complete 40-item Listening mock."""
    raw = max(0, min(40, int(correct_answers)))
    for minimum, band in ((39, 9.0), (37, 8.5), (35, 8.0), (32, 7.5), (30, 7.0), (26, 6.5), (23, 6.0), (18, 5.5), (16, 5.0), (13, 4.5), (10, 4.0), (8, 3.5), (6, 3.0), (4, 2.5), (3, 2.0), (2, 1.5), (1, 1.0)):
        if raw >= minimum:
            return band
    return 0.0
