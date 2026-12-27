"""Original Phase 05 Speaking question bank.

The bank is intentionally deterministic. AI follow-ups may be requested after
an answer, but ordinary topic selection never needs an LLM call.
"""

from __future__ import annotations

from typing import Any


PART1_TOPICS = {
    "Home and hometown": [
        "What do you like most about the place where you live?",
        "Would you like to move to a different home in the future? Why?",
        "What is one change you would make to your neighbourhood?",
        "Is your hometown a good place for young people?",
        "What do visitors usually notice first about your hometown?",
    ],
    "Studies and work": [
        "What subject did you enjoy most at school?",
        "How do you organise your study time?",
        "What skill would you like to learn for your future work?",
        "What makes a workplace comfortable for you?",
        "Do you prefer working alone or with colleagues?",
    ],
    "Hobbies and sports": [
        "What do you usually do when you have free time?",
        "Have your hobbies changed since you were a child?",
        "Do you prefer watching sport or playing it?",
        "What activity helps you relax after a busy day?",
        "Is there a hobby you would like to try?",
    ],
    "Family and food": [
        "How often do you spend time with your family?",
        "Who usually cooks in your home?",
        "What food is popular in your region?",
        "Do you enjoy eating out or cooking at home?",
        "What meal reminds you of your childhood?",
    ],
    "Travel and technology": [
        "What kind of places do you enjoy visiting?",
        "What was your most memorable journey?",
        "How has technology changed your daily routine?",
        "Which device do you use most often?",
        "Do you think people rely too much on mobile phones?",
    ],
    "Daily life and education": [
        "What is the busiest part of your normal day?",
        "Do you prefer mornings or evenings?",
        "What did you learn recently outside a classroom?",
        "Should schools teach more practical skills?",
        "How do you usually make important decisions?",
    ],
    "Free time and community": [
        "Where do people in your area go for entertainment?",
        "Do you often meet friends at weekends?",
        "What public place would you improve locally?",
        "How do you celebrate special occasions?",
        "Would you rather read a book or watch a film?",
    ],
    "Names and routines": [
        "Is your name common in your country?",
        "Do you have a regular morning routine?",
        "What time of day are you most productive?",
        "Do you make lists to remember tasks?",
        "What routine would you like to change?",
    ],
    "Learning preferences": [
        "Do you learn better from books or videos?",
        "What helps you remember new vocabulary?",
        "Do you enjoy learning with other people?",
        "What makes a teacher memorable?",
        "Would you like to study another language?",
    ],
    "Local life": [
        "How has your area changed in recent years?",
        "What is the most useful local service?",
        "Do you know your neighbours well?",
        "What kind of weather do you prefer?",
        "What is one thing you value about your community?",
    ],
}

PART2_CUE_CARDS = [
    {"topic": "a memorable trip", "prompt": "Describe a memorable trip you took.", "points": ["where you went", "who you went with", "what you did", "why you remember it"], "source": "original_phase05"},
    {"topic": "a useful skill", "prompt": "Describe a useful skill you learned outside school or work.", "points": ["what it is", "when you learned it", "how you learned it", "why it is useful"], "source": "original_phase05"},
    {"topic": "a person you admire", "prompt": "Describe a person you admire.", "points": ["who the person is", "how you know them", "what qualities they have", "why you admire them"], "source": "original_phase05"},
    {"topic": "a favourite book", "prompt": "Describe a book you enjoyed reading.", "points": ["what it is about", "when you read it", "what you learned", "why you enjoyed it"], "source": "original_phase05"},
    {"topic": "a sport", "prompt": "Describe a sport you enjoy watching or playing.", "points": ["what the sport is", "when you became interested", "who you do it with", "why you enjoy it"], "source": "original_phase05"},
    {"topic": "a place to visit", "prompt": "Describe a place you would like to visit.", "points": ["where it is", "what you know about it", "what you would do there", "why you want to go"], "source": "original_phase05"},
    {"topic": "an important decision", "prompt": "Describe an important decision you made.", "points": ["what the decision was", "when you made it", "who helped you", "why it mattered"], "source": "original_phase05"},
    {"topic": "an educational experience", "prompt": "Describe a memorable educational experience.", "points": ["what happened", "where it happened", "who was involved", "why it was memorable"], "source": "original_phase05"},
    {"topic": "a helpful neighbour", "prompt": "Describe a neighbour who helped you.", "points": ["who the person is", "what help they gave", "when it happened", "how you felt"], "source": "original_phase05"},
    {"topic": "a family celebration", "prompt": "Describe a family celebration you remember.", "points": ["what was celebrated", "where it took place", "what people did", "why it was special"], "source": "original_phase05"},
    {"topic": "a technology you use", "prompt": "Describe a piece of technology you use often.", "points": ["what it is", "when you got it", "how you use it", "why it is important"], "source": "original_phase05"},
    {"topic": "a quiet place", "prompt": "Describe a quiet place where you like to spend time.", "points": ["where it is", "when you go there", "what you do", "why it is peaceful"], "source": "original_phase05"},
    {"topic": "a difficult challenge", "prompt": "Describe a difficult challenge you overcame.", "points": ["what the challenge was", "when it happened", "what you did", "what you learned"], "source": "original_phase05"},
    {"topic": "a piece of advice", "prompt": "Describe a piece of advice that was useful.", "points": ["what the advice was", "who gave it", "when you received it", "how it helped"], "source": "original_phase05"},
    {"topic": "a creative activity", "prompt": "Describe a creative activity you would like to try.", "points": ["what it is", "how you heard about it", "what you would need", "why it interests you"], "source": "original_phase05"},
    {"topic": "a local event", "prompt": "Describe a local event you attended.", "points": ["what the event was", "where it happened", "what you saw", "why people attended"], "source": "original_phase05"},
    {"topic": "a useful website", "prompt": "Describe a website that is useful to you.", "points": ["what it provides", "how often you use it", "how you found it", "why it is useful"], "source": "original_phase05"},
    {"topic": "a change in your life", "prompt": "Describe a positive change in your life.", "points": ["what changed", "when it happened", "what caused it", "how it affected you"], "source": "original_phase05"},
    {"topic": "a memorable teacher", "prompt": "Describe a teacher who influenced you.", "points": ["who the teacher was", "what they taught", "how they taught", "why you remember them"], "source": "original_phase05"},
    {"topic": "a future plan", "prompt": "Describe a plan you have for the future.", "points": ["what the plan is", "when you made it", "what steps are needed", "why it matters"], "source": "original_phase05"},
]

PART3_TOPICS = [
    ("technology in education", "How has technology changed education?", "What disadvantages can online learning have?"),
    ("public transport", "Why do some people prefer public transport?", "How could cities encourage people to use it?"),
    ("sport and health", "Why should schools provide regular sports activities?", "Can professional sport have negative effects?"),
    ("travel and culture", "How can travel change people's understanding of cultures?", "Should tourism be limited in fragile places?"),
    ("workplace skills", "Which skills will workers need in the future?", "How can employers support lifelong learning?"),
    ("books and media", "Why do people still read books when media is available?", "How might reading habits change?"),
    ("family life", "How has family life changed in recent generations?", "What pressures affect families today?"),
    ("food choices", "Why are eating habits changing in cities?", "How can people make healthier choices?"),
    ("environment", "What responsibilities do individuals have for the environment?", "Which environmental problems need international cooperation?"),
    ("community spaces", "Why are public spaces important in a city?", "How can local people help maintain them?"),
    ("education access", "Why is access to education important?", "What can governments do to reduce educational inequality?"),
    ("work and technology", "How is technology changing the workplace?", "Will automation create as many jobs as it replaces?"),
    ("young people", "What opportunities are important for young people?", "How can communities support young adults?"),
    ("decision-making", "What influences people's major decisions?", "Should young people receive more guidance before decisions?"),
    ("language learning", "Why do people learn foreign languages?", "How might language learning change in the future?"),
    ("cities", "What makes a city pleasant to live in?", "How can cities respond to rapid population growth?"),
    ("leisure", "Why is leisure important for productivity?", "Do people have less genuine free time today?"),
    ("teachers", "What qualities make a teacher effective?", "How should teacher training develop?"),
    ("news", "How do people decide whether news is trustworthy?", "What effect can social media have on public debate?"),
    ("future planning", "Why do some people plan far ahead?", "How should education prepare students for uncertainty?"),
]


def _build_parts() -> tuple[dict[str, Any], ...]:
    part1_questions = [question for questions in PART1_TOPICS.values() for question in questions]
    part3_questions = [question for _, first, second in PART3_TOPICS for question in (first, second)]
    first_card = PART2_CUE_CARDS[0]
    return (
        {"part": 1, "title": "Introduction and interview", "preparation_seconds": 0, "response_seconds": 45, "questions": part1_questions, "cue_card": None, "cue_cards": [], "bullet_points": [], "source": "original_phase05"},
        {"part": 2, "title": "Individual long turn", "preparation_seconds": 60, "response_seconds": 120, "questions": [], "cue_card": first_card["prompt"], "cue_cards": [card["prompt"] for card in PART2_CUE_CARDS], "bullet_points": first_card["points"], "source": "original_phase05"},
        {"part": 3, "title": "Two-way discussion", "preparation_seconds": 15, "response_seconds": 60, "questions": part3_questions, "cue_card": None, "cue_cards": [], "bullet_points": [], "source": "original_phase05"},
    )


SPEAKING_PARTS = _build_parts()
SPEAKING_CATALOG = {
    "part_1": [{"id": f"part1-{index + 1:02d}", "part": 1, "topic": topic, "difficulty": "foundation", "question_type": "introduction_interview", "prompt": prompt, "suggested_response_seconds": 45, "source": "original_phase05"} for topic, prompts in PART1_TOPICS.items() for prompt in prompts for index in [sum(len(items) for name, items in PART1_TOPICS.items() if name < topic) + prompts.index(prompt)]],
    "part_2": [{"id": f"part2-{index + 1:02d}", "part": 2, "topic": card["topic"], "difficulty": "intermediate", "question_type": "cue_card", "prompt": card["prompt"], "bullet_points": card["points"], "preparation_seconds": 60, "suggested_response_seconds": 120, "source": card["source"]} for index, card in enumerate(PART2_CUE_CARDS)],
    "part_3": [{"id": f"part3-{index * 2 + offset + 1:02d}", "part": 3, "topic": topic, "difficulty": "advanced", "question_type": "discussion", "prompt": prompt, "related_cue_card": topic, "suggested_response_seconds": 60, "source": "original_phase05"} for index, (topic, first, second) in enumerate(PART3_TOPICS) for offset, prompt in enumerate((first, second))],
}


def validate_speaking_catalog() -> None:
    for key, expected in (("part_1", 50), ("part_2", 20), ("part_3", 40)):
        items = SPEAKING_CATALOG[key]
        if len(items) != expected or len({item["id"] for item in items}) != expected or len({item["prompt"] for item in items}) != expected:
            raise ValueError(f"Speaking catalog validation failed for {key}")


validate_speaking_catalog()
