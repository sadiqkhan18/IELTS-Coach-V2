"""Curated Phase 3 practice activities.

Activities are static in this phase so the practice experience can ship before
content administration and AI-generated exercises are introduced.
"""

from typing import TypedDict


class PracticeActivity(TypedDict):
    id: str
    skill: str
    title: str
    type: str
    difficulty: str
    duration_minutes: int
    prompt: str
    instructions: list[str]


ACTIVITIES: tuple[PracticeActivity, ...] = (
    {
        "id": "grammar-practice",
        "skill": "grammar",
        "title": "Grammar Practice",
        "type": "Grammar activity",
        "difficulty": "Basic to advanced",
        "duration_minutes": 15,
        "prompt": "Build accurate English grammar through focused questions, explanations, and retryable mistakes.",
        "instructions": ["Choose a topic and difficulty.", "Answer objective and open-ended grammar questions.", "Review the rule and retry incorrect answers."],
    },
    {
        "id": "speaking-part-1-routine",
        "skill": "speaking",
        "title": "Talk about your daily routine",
        "type": "Speaking warm-up",
        "difficulty": "Starter",
        "duration_minutes": 10,
        "prompt": "Describe a typical weekday in your life. Explain what you do in the morning, afternoon, and evening, and say which part you enjoy most.",
        "instructions": ["Speak for 1–2 minutes.", "Give specific examples instead of short answers.", "Review your fluency and vocabulary after recording."],
    },
    {
        "id": "speaking-part-2-place",
        "skill": "speaking",
        "title": "Describe a memorable place",
        "type": "Speaking cue card",
        "difficulty": "Focused",
        "duration_minutes": 15,
        "prompt": "Describe a place you visited that made a strong impression on you. Say where it was, when you went, what you did there, and why you remember it.",
        "instructions": ["Take one minute to plan your answer.", "Speak continuously for up to two minutes.", "Use past tenses and descriptive language."],
    },
    {
        "id": "writing-opinion-technology",
        "skill": "writing",
        "title": "Technology and communication",
        "type": "Writing task 2",
        "difficulty": "Focused",
        "duration_minutes": 40,
        "prompt": "Some people believe technology has made communication easier, while others think it has reduced the quality of personal relationships. Discuss both views and give your own opinion.",
        "instructions": ["Plan your position and two main ideas.", "Write an introduction, body paragraphs, and conclusion.", "Leave time to check grammar and linking phrases."],
    },
    {
        "id": "reading-skimming-headings",
        "skill": "reading",
        "title": "Skimming for main ideas",
        "type": "Reading strategy",
        "difficulty": "Starter",
        "duration_minutes": 12,
        "prompt": "Practice finding the main idea of each paragraph before looking at details. Use a short article from your study material and match each paragraph to a one-line heading.",
        "instructions": ["Read the title and first sentence of each paragraph first.", "Write a heading using your own words.", "Return to the text only to confirm your choices."],
    },
    {
        "id": "listening-note-completion",
        "skill": "listening",
        "title": "Note completion drill",
        "type": "Listening strategy",
        "difficulty": "Starter",
        "duration_minutes": 15,
        "prompt": "Use an IELTS listening section or a clear English podcast. Practise completing notes while listening for names, numbers, dates, and key nouns.",
        "instructions": ["Predict the kind of word needed before listening.", "Listen once without pausing.", "Check spelling and word limits afterwards."],
    },
)


def get_activity(activity_id: str) -> PracticeActivity | None:
    return next((activity for activity in ACTIVITIES if activity["id"] == activity_id), None)
