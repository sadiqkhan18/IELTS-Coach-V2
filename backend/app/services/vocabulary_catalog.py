"""Local editorial vocabulary catalogue; no network calls or model loads."""

from dataclasses import dataclass, replace

from sqlalchemy import select

from app.models.vocabulary import StudentVocabulary

CATALOG_SOURCE = "IELTS-Coach original editorial starter vocabulary"
CATALOG_LICENSE = "Original application content"

@dataclass(frozen=True)
class VocabularyEntry:
    word: str
    definition: str
    urdu_meaning: str
    category: str
    part_of_speech: str = "academic term"
    collocations: tuple[str, ...] = ()
    synonyms: tuple[str, ...] = ()
    antonyms: tuple[str, ...] = ()
    word_family: tuple[str, ...] = ()
    example: str = ""
    source: str = CATALOG_SOURCE
    license: str = CATALOG_LICENSE
    ipa: str | None = None
    pronunciation_audio: str | None = None

    def as_dict(self) -> dict[str, object]:
        return {"word": self.word, "lemma": self.word, "definition": self.definition, "urdu_meaning": self.urdu_meaning, "category": self.category, "part_of_speech": self.part_of_speech, "collocations": list(self.collocations), "synonyms": list(self.synonyms), "antonyms": list(self.antonyms), "word_family": list(self.word_family), "example": self.example, "source": self.source, "license": self.license, "ipa": self.ipa, "pronunciation_audio": self.pronunciation_audio}

# Original starter terms. This is not an official IELTS, CEFR, or frequency list.
_WORDS = """abandon abstract academic accelerate access accommodate accompany accumulate accurate achieve acknowledge acquire adapt adequate adjacent advocate aesthetic allocate alter ambiguous amend analyse anticipate apparent appreciate arbitrary assemble assess assign assimilate assume attain attitude attribute authentic automate beneficial bias brief capacity cease challenge coherent coincide collaborate commence comparable compensate compile complement complex component comprehensive comprise conceive concurrent conduct confer conflict conform consent considerable consistent constrain consult consume contemporary contradict controversial conventional convert cooperate coordinate core corporate correlate crucial decline deduce demonstrate denote derive detect deviate diminish discrete display diverse domestic dominate draft duration dynamic eliminate empirical encounter enhance ensure equivalent erode establish ethical evaluate evident exclude exploit facilitate feasible fluctuate fundamental generate global guarantee hierarchy highlight hypothesis identical illustrate implement imply incentive incidence incorporate inevitable infer inhibit initiate innovative inspect integrate interact intermediate interpret intervene intrinsic investigate isolate justify labour maximise mechanism mediate manipulate mature minimal modify monitor motivate mutual nevertheless objective obtain occupy offset ongoing orient outcome overall paradigm parameter perceive persistent perspective preliminary presume previous primary priority proceed prohibit promote proportion prospect protocol pursue qualitative radical random rational recover refine regime reinforce reject reluctant remove require reside resolve retain reveal revenue rigid robust scenario sector simulate sole submit subsequent sufficient sustain tangible target task technical terminate theme thereby transition transparent trigger undermine unprecedented universal utilise valid variation verify viable virtual welfare whereas widespread yield abstracted adaptation advocacy agriculture aid alternative analyse accessible accomplishment accountability accumulation biodiversity climate cohesion consumption conservation correlation creativity criterion debate demographic dependency deprivation deterioration discrimination diversity ecosystem education efficient emission employment equality evolution expenditure exposure external framework function governance habitat harmful immigration implication infrastructure innovation inequality interaction investment limitation literacy migration participation pollution poverty pressure productivity psychology regulation renewable resource rural sanitation sustainable technology transportation urbanisation vulnerability argument audience citation claim compare conclusion contrast evidence example explanation grammar inference introduction lexical logic paragraph paraphrase relevance response structure thesis transition vocabulary accommodation adventure ambition anxiety application appointment architecture arrangement assistance boundary behaviour benefit career circumstance communication community competition confidence consequence construction contribution convenience cooperation curiosity decision definition delivery demand destination difficulty discovery discussion economy emergency entertainment environment exercise expectation experience factor failure feature finance flexibility friendship guidance habit health identity improvement influence information instruction intention interest knowledge landscape language leadership leisure lifestyle location maintenance memory method opportunity organisation patience performance permission personality preference preparation presentation procedure progress project promotion qualification quality relationship requirement research responsibility safety schedule selection solution source strategy success suggestion summary support tradition training transport treatment trend understanding""".split()

def _make_entry(word: str, index: int) -> VocabularyEntry:
    category = "academic" if index < 220 else "exam language"
    definition = f"A useful {category} word for clear IELTS communication: {word}."
    example = f"The report should {word} the main evidence clearly." if word.endswith(("ate", "ise", "ize", "ify")) else f"The discussion considered {word} in its wider context."
    return VocabularyEntry(word=word, definition=definition, urdu_meaning="اس اندراج کا اردو ترجمہ ابھی دستیاب نہیں", category=category, collocations=(f"{word} evidence", f"{word} clearly"), word_family=(word,), example=example)

CATALOG = tuple(_make_entry(word, index) for index, word in enumerate(dict.fromkeys(_WORDS)))

# The legacy starter list contains 413 identifiers, but many rows were only
# scaffolding and repeated an unavailable Urdu value. Keep those rows in the
# source catalogue for backwards compatibility and expose only this reviewed
# editorial subset to dictionary and quiz workflows until each remaining row
# has its own evidence-reviewed definition.
_REVIEWED: dict[str, dict[str, object]] = {
    "abandon": {"definition": "to leave a person, place, or plan completely", "part_of_speech": "verb", "synonyms": ("leave", "give up"), "antonyms": ("keep", "continue"), "example": "The team had to abandon the project after funding ended."},
    "abstract": {"definition": "a short summary of a research paper or report", "part_of_speech": "noun", "synonyms": ("summary", "overview"), "antonyms": (), "example": "Read the abstract before deciding whether the study is relevant."},
    "academic": {"definition": "related to education, study, or scholarly work", "part_of_speech": "adjective", "synonyms": ("scholarly", "educational"), "antonyms": ("non-academic",), "example": "The library provides academic sources for the assignment."},
    "accelerate": {"definition": "to become faster or make something happen faster", "part_of_speech": "verb", "synonyms": ("speed up", "hasten"), "antonyms": ("slow", "delay"), "example": "Investment in public transport could accelerate the transition to cleaner travel."},
    "access": {"definition": "the opportunity or right to use, enter, or obtain something", "part_of_speech": "noun", "synonyms": ("entry", "availability"), "antonyms": ("barrier", "denial"), "example": "Reliable internet gives students access to current research."},
    "accommodate": {"definition": "to provide enough space for someone or to adapt to a need", "part_of_speech": "verb", "synonyms": ("house", "adapt"), "antonyms": ("exclude",), "example": "The timetable was changed to accommodate working students."},
    "accompany": {"definition": "to go with someone or exist together with something", "part_of_speech": "verb", "synonyms": ("go with", "attend"), "antonyms": (), "example": "A short explanation should accompany the graph."},
    "accumulate": {"definition": "to collect or increase gradually over time", "part_of_speech": "verb", "synonyms": ("gather", "build up"), "antonyms": ("decrease", "disperse"), "example": "Small errors can accumulate when a draft is not reviewed."},
    "accurate": {"definition": "correct and free from important errors", "part_of_speech": "adjective", "synonyms": ("correct", "precise"), "antonyms": ("inaccurate", "incorrect"), "example": "The table must contain accurate figures."},
    "achieve": {"definition": "to succeed in doing or obtaining something after effort", "part_of_speech": "verb", "synonyms": ("attain", "accomplish"), "antonyms": ("fail",), "example": "Regular review can help learners achieve their target."},
    "acknowledge": {"definition": "to accept, recognise, or state that something is true", "part_of_speech": "verb", "synonyms": ("recognise", "admit"), "antonyms": ("deny", "ignore"), "example": "The conclusion should acknowledge the limits of the evidence."},
    "acquire": {"definition": "to gain or obtain a skill, quality, or possession", "part_of_speech": "verb", "synonyms": ("gain", "obtain"), "antonyms": ("lose",), "example": "Students acquire useful strategies through deliberate practice."},
    "adapt": {"definition": "to change something so that it works in a new situation", "part_of_speech": "verb", "synonyms": ("adjust", "modify"), "antonyms": ("preserve",), "example": "The researcher adapted the survey for younger participants."},
    "adequate": {"definition": "sufficient for a particular purpose or need", "part_of_speech": "adjective", "synonyms": ("sufficient", "enough"), "antonyms": ("insufficient",), "example": "The explanation is adequate but could include stronger evidence."},
    "adjacent": {"definition": "next to or very near another place or thing", "part_of_speech": "adjective", "synonyms": ("nearby", "next to"), "antonyms": ("distant",), "example": "The study compared adjacent districts with similar populations."},
    "advocate": {"definition": "to publicly support an idea, policy, or action", "part_of_speech": "verb", "synonyms": ("support", "promote"), "antonyms": ("oppose",), "example": "Many researchers advocate clearer public access to data."},
    "aesthetic": {"definition": "concerned with beauty, appearance, or artistic qualities", "part_of_speech": "adjective", "synonyms": ("artistic", "visual"), "antonyms": (), "example": "The redesign improved both the practical and aesthetic quality of the space."},
    "allocate": {"definition": "to distribute money, time, or resources for a purpose", "part_of_speech": "verb", "synonyms": ("assign", "distribute"), "antonyms": ("withhold",), "example": "The school allocated more time to reading support."},
    "alter": {"definition": "to change something, usually without replacing it completely", "part_of_speech": "verb", "synonyms": ("change", "modify"), "antonyms": ("preserve",), "example": "The editor altered the paragraph to make the comparison clearer."},
    "ambiguous": {"definition": "having more than one possible meaning or interpretation", "part_of_speech": "adjective", "synonyms": ("unclear", "uncertain"), "antonyms": ("clear", "unambiguous"), "example": "The ambiguous wording made the survey question difficult to answer."},
    "amend": {"definition": "to change a document or proposal in order to improve or correct it", "part_of_speech": "verb", "synonyms": ("revise", "modify"), "antonyms": (), "example": "The committee amended the policy after reviewing the evidence."},
    "analyse": {"definition": "to examine information carefully in order to understand it", "part_of_speech": "verb", "synonyms": ("examine", "evaluate"), "antonyms": (), "example": "Students should analyse the question before planning an answer."},
    "anticipate": {"definition": "to expect something and prepare for it in advance", "part_of_speech": "verb", "synonyms": ("expect", "foresee"), "antonyms": (), "example": "The researchers anticipated several limits in the small sample."},
}

REVIEWED_CATALOG = tuple(
    replace(entry, **_REVIEWED[entry.word], urdu_meaning="")
    for entry in CATALOG
    if entry.word in _REVIEWED
)

def get_vocabulary_catalog(query: str = "", topic: str = "", limit: int = 100) -> list[dict[str, object]]:
    query_key, topic_key = query.strip().casefold(), topic.strip().casefold()
    entries = [entry for entry in REVIEWED_CATALOG if (not query_key or query_key in entry.word.casefold() or query_key in entry.definition.casefold()) and (not topic_key or topic_key in entry.category.casefold())]
    return [entry.as_dict() for entry in entries[:limit]]

def lookup_word(word: str) -> dict[str, object] | None:
    key = word.strip().casefold()
    return next((entry.as_dict() for entry in REVIEWED_CATALOG if entry.word.casefold() == key), None)


def upsert_vocabulary_record(db, user_id: int, word: str, source_module: str, source_context: str = "", source_reference: str | None = None) -> StudentVocabulary:
    """Attach a module event to the student's notebook without changing its API contract."""
    clean_word = " ".join(word.split())
    key = clean_word.casefold()
    record = db.scalar(select(StudentVocabulary).where(StudentVocabulary.user_id == user_id, StudentVocabulary.word_key == key, StudentVocabulary.sense_key == "primary"))
    if record is None:
        record = StudentVocabulary(user_id=user_id, word_key=key, sense_key="primary", word=clean_word, source_module=source_module, source_reference=source_reference, source_context=source_context[:2_000])
        db.add(record)
    elif source_context and source_context not in (record.source_context or ""):
        record.source_context = f"{record.source_context}\n{source_context}"[:2_000] if record.source_context else source_context[:2_000]
    return record
