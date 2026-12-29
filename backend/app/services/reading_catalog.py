"""Small, reviewed Academic Reading practice catalog.

Answer keys and evidence stay server-side. The catalog is intentionally local
and deterministic until a content-management workflow can review larger banks.
"""

from __future__ import annotations

from typing import TypedDict


class ReadingQuestion(TypedDict):
    id: str
    question_type: str
    prompt: str
    options: list[str]
    answer: str
    accepted_answers: list[str]
    word_limit: int | None
    evidence: str
    explanation: str


class ReadingPassage(TypedDict):
    id: str
    title: str
    topic: str
    difficulty: str
    duration_minutes: int
    passage: str
    questions: list[ReadingQuestion]


CORE_READING_PASSAGES: tuple[ReadingPassage, ...] = (
    {
        "id": "urban-tree-canopy",
        "title": "The value of an urban tree canopy",
        "topic": "Cities and environment",
        "difficulty": "intermediate",
        "duration_minutes": 12,
        "passage": (
            "Cities are often warmer than surrounding rural areas because roads and buildings absorb heat. "
            "One response is to expand the urban tree canopy: the combined cover provided by trees when viewed from above. "
            "Trees provide shade and release water vapour, which can reduce surface temperatures. They may also slow rainfall "
            "and help prevent small floods by allowing water to enter the soil. However, planting trees is not a complete solution. "
            "Young trees require several years of care, and poorly chosen species can damage pavements or consume scarce water. "
            "For this reason, planners increasingly select species that suit local soil and climate conditions. "
            "Successful programmes also involve residents, who can report damaged trees and help protect newly planted areas."
        ),
        "questions": [
            {
                "id": "utc-mcq",
                "question_type": "multiple_choice",
                "prompt": "What is the main purpose of the passage?",
                "options": [
                    "To compare rural and urban transport",
                    "To explain benefits and limits of urban tree planting",
                    "To argue that all city trees should be removed",
                ],
                "answer": "To explain benefits and limits of urban tree planting",
                "accepted_answers": [],
                "word_limit": None,
                "evidence": "One response is to expand the urban tree canopy... However, planting trees is not a complete solution.",
                "explanation": "The passage presents advantages of trees and practical limits on planting programmes.",
            },
            {
                "id": "utc-tfng",
                "question_type": "true_false_not_given",
                "prompt": "Trees can help reduce the temperature of some urban surfaces.",
                "options": ["True", "False", "Not Given"],
                "answer": "True",
                "accepted_answers": [],
                "word_limit": None,
                "evidence": "Trees provide shade and release water vapour, which can reduce surface temperatures.",
                "explanation": "The statement directly agrees with the passage.",
            },
            {
                "id": "utc-heading",
                "question_type": "matching_headings",
                "prompt": "Choose the best heading for the paragraph about selecting tree species.",
                "options": ["i. Choosing suitable trees", "ii. Measuring city traffic", "iii. The history of parks"],
                "answer": "i. Choosing suitable trees",
                "accepted_answers": ["i", "i. choosing suitable trees"],
                "word_limit": None,
                "evidence": "Planners increasingly select species that suit local soil and climate conditions.",
                "explanation": "The paragraph focuses on matching species to local conditions.",
            },
            {
                "id": "utc-completion",
                "question_type": "sentence_completion",
                "prompt": "Trees can slow rainfall and help prevent small ______.",
                "options": [],
                "answer": "floods",
                "accepted_answers": ["flood", "floods"],
                "word_limit": 1,
                "evidence": "They may also slow rainfall and help prevent small floods by allowing water to enter the soil.",
                "explanation": "The missing word is stated in the sentence about rainfall.",
            },
            {
                "id": "utc-short",
                "question_type": "short_answer",
                "prompt": "Who can report damaged trees?",
                "options": [],
                "answer": "residents",
                "accepted_answers": ["residents", "local residents"],
                "word_limit": 2,
                "evidence": "Successful programmes also involve residents, who can report damaged trees.",
                "explanation": "The passage identifies residents as the people who can report damage.",
            },
            {
                "id": "utc-ynng",
                "question_type": "yes_no_not_given",
                "prompt": "The passage claims that planting trees alone can solve urban flooding.",
                "options": ["Yes", "No", "Not Given"],
                "answer": "No",
                "accepted_answers": [],
                "word_limit": None,
                "evidence": "However, planting trees is not a complete solution.",
                "explanation": "The passage rejects the idea that planting is a complete solution.",
            },
            {
                "id": "utc-info",
                "question_type": "matching_information",
                "prompt": "Which paragraph contains information about community involvement?",
                "options": ["Paragraph 1", "Paragraph 2", "Paragraph 3"],
                "answer": "Paragraph 1",
                "accepted_answers": ["1", "paragraph 1"],
                "word_limit": None,
                "evidence": "Successful programmes also involve residents, who can report damaged trees.",
                "explanation": "The local practice passage is presented as one paragraph, so the community information is in Paragraph 1.",
            },
            {
                "id": "utc-summary",
                "question_type": "summary_completion",
                "prompt": "Trees release water ______, which can reduce surface temperatures.",
                "options": [],
                "answer": "vapour",
                "accepted_answers": ["vapor", "vapour"],
                "word_limit": 1,
                "evidence": "Trees provide shade and release water vapour, which can reduce surface temperatures.",
                "explanation": "The missing word is taken directly from the passage.",
            },
        ],
    },
)


ADDITIONAL_READING_PASSAGES: tuple[ReadingPassage, ...] = (
    {
        "id": "pollinators-food-security",
        "title": "Pollinators and food security",
        "topic": "Agriculture and ecology",
        "difficulty": "intermediate",
        "duration_minutes": 12,
        "passage": (
            "Many food crops depend on insects to move pollen between flowers. Bees are particularly effective because their bodies carry pollen as they visit many flowers. "
            "Commercial farms sometimes place managed hives near orchards during flowering, but wild insects also make an important contribution.\n\n"
            "Pollinator numbers can fall when habitats are removed, pesticides are used carelessly, or flowering plants disappear between seasons. Farmers and local authorities can respond by planting field margins, protecting nesting sites, and reducing pesticide use when flowers are open. These measures do not guarantee a larger harvest every year, because weather and soil conditions also affect crops, but they can make agricultural systems more resilient."
        ),
        "questions": [
            {"id": "pfs-mcq", "question_type": "multiple_choice", "prompt": "Why are bees described as effective pollinators?", "options": ["They avoid flowering plants", "Their bodies carry pollen between flowers", "They improve soil quality"], "answer": "Their bodies carry pollen between flowers", "accepted_answers": [], "word_limit": None, "evidence": "Bees are particularly effective because their bodies carry pollen as they visit many flowers.", "explanation": "The passage directly gives the reason for their effectiveness."},
            {"id": "pfs-tfng", "question_type": "true_false_not_given", "prompt": "Only managed honeybees contribute to crop pollination.", "options": ["True", "False", "Not Given"], "answer": "False", "accepted_answers": [], "word_limit": None, "evidence": "Wild insects also make an important contribution.", "explanation": "The passage states that wild insects contribute as well."},
            {"id": "pfs-heading", "question_type": "matching_headings", "prompt": "Choose the best heading for the paragraph about actions to protect pollinators.", "options": ["i. Practical protection measures", "ii. The history of farming", "iii. A definition of pollen"], "answer": "i. Practical protection measures", "accepted_answers": ["i"], "word_limit": None, "evidence": "Farmers and local authorities can respond by planting field margins, protecting nesting sites, and reducing pesticide use.", "explanation": "The paragraph lists practical measures rather than history or definitions."},
            {"id": "pfs-completion", "question_type": "sentence_completion", "prompt": "Commercial farms may place managed ______ near orchards.", "options": [], "answer": "hives", "accepted_answers": ["hive", "hives"], "word_limit": 1, "evidence": "Commercial farms sometimes place managed hives near orchards during flowering.", "explanation": "The missing noun is stated in the first paragraph."},
            {"id": "pfs-short", "question_type": "short_answer", "prompt": "What can disappear between seasons?", "options": [], "answer": "flowering plants", "accepted_answers": ["flowering plant", "flowering plants"], "word_limit": 2, "evidence": "Flowering plants disappear between seasons.", "explanation": "The passage names flowering plants as a seasonal habitat problem."},
            {"id": "pfs-ynng", "question_type": "yes_no_not_given", "prompt": "The measures described guarantee a larger harvest every year.", "options": ["Yes", "No", "Not Given"], "answer": "No", "accepted_answers": [], "word_limit": None, "evidence": "These measures do not guarantee a larger harvest every year.", "explanation": "The passage explicitly rejects a guarantee."},
            {"id": "pfs-info", "question_type": "matching_information", "prompt": "Which paragraph explains why bees carry pollen effectively?", "options": ["Paragraph 1", "Paragraph 2", "Paragraph 3"], "answer": "Paragraph 1", "accepted_answers": ["1", "paragraph 1"], "word_limit": None, "evidence": "Bees are particularly effective because their bodies carry pollen as they visit many flowers.", "explanation": "This information appears in the first paragraph."},
            {"id": "pfs-summary", "question_type": "summary_completion", "prompt": "Farmers can protect pollinators by planting field ______.", "options": [], "answer": "margins", "accepted_answers": ["margin", "margins"], "word_limit": 1, "evidence": "Farmers and local authorities can respond by planting field margins.", "explanation": "The answer is taken from the list of protection measures."},
        ],
    },
    {
        "id": "museum-digital-archives",
        "title": "Museums and digital archives",
        "topic": "Culture and technology",
        "difficulty": "intermediate",
        "duration_minutes": 12,
        "passage": (
            "Museums once treated their collections mainly as objects to be stored and displayed in one building. Digital photography has changed that model. A high-resolution image can let researchers inspect a fragile object without handling it, while a searchable catalogue can connect related items held in different institutions.\n\n"
            "Digitisation does not remove the need for physical museums. Visitors still value scale, texture, and the social experience of seeing an object with others. Digital records also require maintenance: file formats become obsolete, descriptive information can be incomplete, and copyright may restrict public access. The strongest archive therefore combines careful preservation with useful online access rather than assuming that one can replace the other."
        ),
        "questions": [
            {"id": "mda-mcq", "question_type": "multiple_choice", "prompt": "What change is associated with digital photography?", "options": ["Objects no longer need preservation", "Researchers can inspect some objects without handling them", "Museums have stopped displaying objects"], "answer": "Researchers can inspect some objects without handling them", "accepted_answers": [], "word_limit": None, "evidence": "A high-resolution image can let researchers inspect a fragile object without handling it.", "explanation": "The passage identifies remote inspection as a benefit."},
            {"id": "mda-tfng", "question_type": "true_false_not_given", "prompt": "Online catalogues can connect items from different institutions.", "options": ["True", "False", "Not Given"], "answer": "True", "accepted_answers": [], "word_limit": None, "evidence": "A searchable catalogue can connect related items held in different institutions.", "explanation": "The statement repeats the passage's claim."},
            {"id": "mda-heading", "question_type": "matching_headings", "prompt": "Choose the best heading for the paragraph about limitations of digital archives.", "options": ["i. Why online access is effortless", "ii. Problems that archives must manage", "iii. The origin of museums"], "answer": "ii. Problems that archives must manage", "accepted_answers": ["ii"], "word_limit": None, "evidence": "Digital records also require maintenance: file formats become obsolete... and copyright may restrict public access.", "explanation": "The paragraph focuses on maintenance and access problems."},
            {"id": "mda-completion", "question_type": "sentence_completion", "prompt": "A searchable catalogue can connect related items held in different ______.", "options": [], "answer": "institutions", "accepted_answers": ["institution", "institutions"], "word_limit": 1, "evidence": "A searchable catalogue can connect related items held in different institutions.", "explanation": "The missing word is stated in the first paragraph."},
            {"id": "mda-short", "question_type": "short_answer", "prompt": "What may restrict public access to digital records?", "options": [], "answer": "copyright", "accepted_answers": ["copyright restrictions"], "word_limit": 2, "evidence": "Copyright may restrict public access.", "explanation": "Copyright is named as an access limitation."},
            {"id": "mda-ynng", "question_type": "yes_no_not_given", "prompt": "The passage argues that digital archives should completely replace museums.", "options": ["Yes", "No", "Not Given"], "answer": "No", "accepted_answers": [], "word_limit": None, "evidence": "Digitisation does not remove the need for physical museums.", "explanation": "The passage says physical museums remain valuable."},
            {"id": "mda-info", "question_type": "matching_information", "prompt": "Which paragraph mentions visitors' social experience?", "options": ["Paragraph 1", "Paragraph 2", "Paragraph 3"], "answer": "Paragraph 2", "accepted_answers": ["2", "paragraph 2"], "word_limit": None, "evidence": "Visitors still value scale, texture, and the social experience of seeing an object with others.", "explanation": "This detail is in the second paragraph."},
            {"id": "mda-summary", "question_type": "summary_completion", "prompt": "A strong archive combines preservation with useful online ______.", "options": [], "answer": "access", "accepted_answers": [], "word_limit": 1, "evidence": "The strongest archive therefore combines careful preservation with useful online access.", "explanation": "The final sentence supplies the missing word."},
        ],
    },
    {
        "id": "sleep-and-memory",
        "title": "Sleep and memory",
        "topic": "Health and learning",
        "difficulty": "advanced",
        "duration_minutes": 12,
        "passage": (
            "Learning does not end when a study session finishes. During sleep, the brain repeatedly activates some recently formed patterns, a process often called consolidation. This activity can strengthen the ability to recall information later, although sleep is not a substitute for deliberate practice.\n\n"
            "Researchers distinguish between several stages of sleep, and different stages may support different kinds of memory. Experiments commonly compare a group that sleeps with a group that remains awake for the same period. Results vary according to the task, the learner, and the timing of the test. A sensible study plan therefore combines spaced review with regular sleep instead of relying on an all-night session."
        ),
        "questions": [
            {"id": "sm-mcq", "question_type": "multiple_choice", "prompt": "What is consolidation in this passage?", "options": ["Forgetting after a study session", "Reactivation of recently formed patterns during sleep", "A method for measuring classroom size"], "answer": "Reactivation of recently formed patterns during sleep", "accepted_answers": [], "word_limit": None, "evidence": "During sleep, the brain repeatedly activates some recently formed patterns, a process often called consolidation.", "explanation": "The passage defines consolidation in this way."},
            {"id": "sm-tfng", "question_type": "true_false_not_given", "prompt": "Sleep can replace deliberate practice.", "options": ["True", "False", "Not Given"], "answer": "False", "accepted_answers": [], "word_limit": None, "evidence": "Sleep is not a substitute for deliberate practice.", "explanation": "The passage explicitly says practice is still needed."},
            {"id": "sm-heading", "question_type": "matching_headings", "prompt": "Choose the best heading for the paragraph about research comparisons.", "options": ["i. How sleep experiments are compared", "ii. The invention of alarm clocks", "iii. Why all tests have identical results"], "answer": "i. How sleep experiments are compared", "accepted_answers": ["i"], "word_limit": None, "evidence": "Experiments commonly compare a group that sleeps with a group that remains awake for the same period.", "explanation": "The paragraph explains comparison design and variation in results."},
            {"id": "sm-completion", "question_type": "sentence_completion", "prompt": "Sleep may strengthen the ability to ______ information later.", "options": [], "answer": "recall", "accepted_answers": [], "word_limit": 1, "evidence": "This activity can strengthen the ability to recall information later.", "explanation": "The missing verb appears directly in the passage."},
            {"id": "sm-short", "question_type": "short_answer", "prompt": "What should be combined with regular sleep in a sensible study plan?", "options": [], "answer": "spaced review", "accepted_answers": ["spaced reviews"], "word_limit": 2, "evidence": "A sensible study plan therefore combines spaced review with regular sleep.", "explanation": "The plan combines sleep and spaced review."},
            {"id": "sm-ynng", "question_type": "yes_no_not_given", "prompt": "All learners show identical results in sleep experiments.", "options": ["Yes", "No", "Not Given"], "answer": "No", "accepted_answers": [], "word_limit": None, "evidence": "Results vary according to the task, the learner, and the timing of the test.", "explanation": "The passage says results vary."},
            {"id": "sm-info", "question_type": "matching_information", "prompt": "Which paragraph introduces the term consolidation?", "options": ["Paragraph 1", "Paragraph 2", "Paragraph 3"], "answer": "Paragraph 1", "accepted_answers": ["1", "paragraph 1"], "word_limit": None, "evidence": "A process often called consolidation.", "explanation": "The term is introduced in the first paragraph."},
            {"id": "sm-summary", "question_type": "summary_completion", "prompt": "Researchers may compare people who sleep with people who remain ______.", "options": [], "answer": "awake", "accepted_answers": [], "word_limit": 1, "evidence": "Experiments commonly compare a group that sleeps with a group that remains awake.", "explanation": "The summary restates the comparison in the passage."},
        ],
    },
    {
        "id": "coastal-wetlands",
        "title": "Coastal wetlands and storm protection",
        "topic": "Climate and geography",
        "difficulty": "advanced",
        "duration_minutes": 12,
        "passage": (
            "Coastal wetlands include marshes, mangrove forests, and other waterlogged habitats near the sea. Their dense vegetation can slow waves and trap sediment, reducing the force that reaches nearby settlements. Wetlands also provide nursery grounds for fish and store carbon in their soils.\n\n"
            "Despite these benefits, wetlands are often drained for construction or separated from rivers by barriers. Restoration projects may rebuild tidal channels or replant native vegetation, but success depends on local conditions. Engineers sometimes combine restored wetlands with sea walls rather than treating either approach as universal. Long-term monitoring is essential because coastlines shift and a project that works in one estuary may not work in another."
        ),
        "questions": [
            {"id": "cw-mcq", "question_type": "multiple_choice", "prompt": "How can dense wetland vegetation protect settlements?", "options": ["By increasing wave force", "By slowing waves and trapping sediment", "By removing all coastal water"], "answer": "By slowing waves and trapping sediment", "accepted_answers": [], "word_limit": None, "evidence": "Their dense vegetation can slow waves and trap sediment, reducing the force that reaches nearby settlements.", "explanation": "The passage links vegetation to reduced wave force."},
            {"id": "cw-tfng", "question_type": "true_false_not_given", "prompt": "All wetlands have exactly the same restoration requirements.", "options": ["True", "False", "Not Given"], "answer": "False", "accepted_answers": [], "word_limit": None, "evidence": "Success depends on local conditions.", "explanation": "Local conditions mean requirements cannot be assumed to be identical."},
            {"id": "cw-heading", "question_type": "matching_headings", "prompt": "Choose the best heading for the paragraph about combining restoration with engineering.", "options": ["i. A single universal solution", "ii. Restoration and local planning", "iii. The chemistry of seawater"], "answer": "ii. Restoration and local planning", "accepted_answers": ["ii"], "word_limit": None, "evidence": "Engineers sometimes combine restored wetlands with sea walls rather than treating either approach as universal.", "explanation": "The paragraph stresses combined approaches and local planning."},
            {"id": "cw-completion", "question_type": "sentence_completion", "prompt": "Wetland vegetation can trap ______.", "options": [], "answer": "sediment", "accepted_answers": [], "word_limit": 1, "evidence": "Their dense vegetation can slow waves and trap sediment.", "explanation": "The missing noun is stated in the first paragraph."},
            {"id": "cw-short", "question_type": "short_answer", "prompt": "What do wetlands store in their soils?", "options": [], "answer": "carbon", "accepted_answers": [], "word_limit": 1, "evidence": "Wetlands also provide nursery grounds for fish and store carbon in their soils.", "explanation": "Carbon is the stored material named by the passage."},
            {"id": "cw-ynng", "question_type": "yes_no_not_given", "prompt": "The passage says sea walls are always better than wetlands.", "options": ["Yes", "No", "Not Given"], "answer": "No", "accepted_answers": [], "word_limit": None, "evidence": "Engineers sometimes combine restored wetlands with sea walls rather than treating either approach as universal.", "explanation": "The passage rejects treating one approach as universally best."},
            {"id": "cw-info", "question_type": "matching_information", "prompt": "Which paragraph mentions long-term monitoring?", "options": ["Paragraph 1", "Paragraph 2", "Paragraph 3"], "answer": "Paragraph 2", "accepted_answers": ["2", "paragraph 2"], "word_limit": None, "evidence": "Long-term monitoring is essential because coastlines shift.", "explanation": "Monitoring is discussed in the second paragraph."},
            {"id": "cw-summary", "question_type": "summary_completion", "prompt": "A project may fail to transfer because coastlines ______.", "options": [], "answer": "shift", "accepted_answers": [], "word_limit": 1, "evidence": "Long-term monitoring is essential because coastlines shift.", "explanation": "The summary uses the verb given in the final sentence."},
        ],
    },
)


from app.services.reading_catalog_phase03 import PHASE03_PASSAGES


ACADEMIC_MOCK_PASSAGES: tuple[ReadingPassage, ...] = CORE_READING_PASSAGES + ADDITIONAL_READING_PASSAGES
GENERAL_TRAINING_MOCK_PASSAGES: tuple[ReadingPassage, ...] = tuple(
    passage for passage in PHASE03_PASSAGES if passage.get("track") == "general_training"
)
READING_PASSAGES: tuple[ReadingPassage, ...] = ACADEMIC_MOCK_PASSAGES + PHASE03_PASSAGES


def validate_reading_catalog() -> None:
    """Fail fast when authored IDs, question evidence, or answer options drift."""

    def evidence_present(text: str, evidence: str) -> bool:
        cursor = 0
        for part in (piece.strip() for piece in evidence.casefold().split("...")):
            if not part:
                continue
            position = text.casefold().find(part.rstrip(".,;:!?"), cursor)
            if position < 0:
                return False
            cursor = position + len(part)
        return True

    passage_ids: set[str] = set()
    for passage in READING_PASSAGES:
        if passage["id"] in passage_ids:
            raise ValueError(f"Duplicate Reading passage ID: {passage['id']}")
        passage_ids.add(passage["id"])
        question_ids: set[str] = set()
        for question in passage["questions"]:
            if question["id"] in question_ids:
                raise ValueError(f"Duplicate Reading question ID: {question['id']}")
            question_ids.add(question["id"])
            if not evidence_present(passage["passage"], question["evidence"]):
                raise ValueError(f"Question evidence is not in passage: {question['id']}")
            if question["question_type"] in {"multiple_choice", "true_false_not_given", "yes_no_not_given", "matching_headings", "matching_information"} and question["answer"] not in question["options"] and question["question_type"] != "matching_headings":
                raise ValueError(f"Answer option is missing: {question['id']}")


validate_reading_catalog()


def get_reading_passage(passage_id: str) -> ReadingPassage | None:
    return next((passage for passage in READING_PASSAGES if passage["id"] == passage_id), None)


def estimated_reading_band(percentage: float, track: str = "academic") -> float:
    """Map a short practice percentage to a clearly labelled estimate."""

    if track == "general_training":
        if percentage >= 95:
            return 8.5
        if percentage >= 87.5:
            return 7.5
        if percentage >= 75:
            return 6.5
        if percentage >= 65:
            return 5.5
        if percentage >= 55:
            return 5.0
        if percentage >= 45:
            return 4.5
        return 4.0
    if percentage >= 90:
        return 8.5
    if percentage >= 80:
        return 7.5
    if percentage >= 70:
        return 6.5
    if percentage >= 60:
        return 5.5
    if percentage >= 50:
        return 5.0
    if percentage >= 40:
        return 4.5
    return 4.0


def reading_band_from_raw(correct_answers: int, track: str = "academic") -> float:
    """Average IELTS guidance for a complete 40-item Reading test."""
    raw = max(0, min(40, int(correct_answers)))
    academic = ((39, 9.0), (37, 8.5), (35, 8.0), (33, 7.5), (30, 7.0), (27, 6.5), (23, 6.0), (19, 5.5), (15, 5.0), (13, 4.5), (10, 4.0), (8, 3.5), (6, 3.0), (4, 2.5), (3, 2.0), (2, 1.5), (1, 1.0))
    general = ((40, 9.0), (39, 8.5), (37, 8.0), (36, 7.5), (34, 7.0), (32, 6.5), (30, 6.0), (27, 5.5), (23, 5.0), (19, 4.5), (15, 4.0), (12, 3.5), (9, 3.0), (6, 2.5), (4, 2.0), (3, 1.5), (0, 1.0))
    for minimum, band in (general if track == "general_training" else academic):
        if raw >= minimum:
            return band
    return 0.0
