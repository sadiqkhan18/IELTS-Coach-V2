"""Controlled PDF storage and original starter booklet generation."""

from __future__ import annotations

from io import BytesIO
from pathlib import Path
import re
from uuid import uuid4

from app.config import get_settings

from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4


STARTER_BOOKS = (
    {"slug": "clear-academic-paragraphs", "title": "Clear Academic Paragraphs", "author": "IELTS-Coach editorial team", "description": "An original short booklet on claims, evidence, cohesion, and revision.", "category": "Academic reading", "difficulty": "intermediate", "pages": ["Clear Academic Paragraphs\nA practical reading booklet\n\nAcademic writing becomes easier to read when each paragraph has one clear job. Start with a claim, then give evidence, explanation, and a link to the next idea.", "Claims and evidence\n\nA claim is the point a writer wants the reader to accept. Evidence may be a measurement, example, observation, or carefully attributed source. Ask whether the evidence actually supports the claim.", "Cohesion\n\nReference words, repeated key terms, and logical connectors help readers follow an argument. Cohesion should make relationships visible; it should not hide a weak connection behind a connector.", "Revision checklist\n\nRead the first sentence of every paragraph. If the sequence of ideas is unclear, move or rewrite the paragraph before polishing individual words."]},
    {"slug": "grammar-in-context", "title": "Grammar in Context", "author": "IELTS-Coach editorial team", "description": "An original guide that explains useful grammar through short reading passages.", "category": "Grammar", "difficulty": "foundation", "pages": ["Grammar in Context\nAn original learning booklet\n\nGrammar is a set of choices about relationships between words. Good readers notice who acts, what changes, and when an event happens.", "Time and aspect\n\nThe past simple places an event in a finished time. The present perfect connects a past event to the present. Choose the form that matches the meaning, not just a familiar time word.", "Clauses\n\nA relative clause adds information about a noun. A conditional clause links a condition to a possible result. Read the whole sentence before deciding what a clause is doing.", "Practice\n\nUnderline the main verb in a paragraph. Then identify one clause that adds time, reason, contrast, or condition. This turns passive reading into a small investigation."]},
    {"slug": "vocabulary-through-context", "title": "Vocabulary Through Context", "author": "IELTS-Coach editorial team", "description": "An original vocabulary booklet about inferring meaning and recording useful context.", "category": "Vocabulary", "difficulty": "intermediate", "pages": ["Vocabulary Through Context\n\nA word is easier to remember when it is attached to a situation, a collocation, and a sentence that matters to the learner.", "Use nearby evidence\n\nDefinitions, examples, contrast markers, and repeated ideas can narrow a word's meaning. Treat a first guess as a hypothesis and check it against the whole paragraph.", "Collocations\n\nWords often travel in preferred combinations. Notice whether a writer says strong evidence, reach a conclusion, or pose a challenge. Store the phrase with the word.", "Make it yours\n\nWrite one honest example from your own study life. If the word came from a book, save the book and page context so you can review the original use."]},
    {"slug": "short-stories-reading-room", "title": "Short Stories Reading Room", "author": "IELTS-Coach editorial team", "description": "A four-page original collection of compact stories for independent reading practice.", "category": "Short stories", "difficulty": "intermediate", "pages": ["Short Stories Reading Room\nThe Last Window\n\nMina repaired old windows in a narrow street. Every evening, one window caught the last gold light, and she used it to decide when to close the shop.", "The visitor\n\nOne winter afternoon, a stranger asked for a pane of blue glass. Mina had none, but she showed him a piece saved for a greenhouse. He returned the next day with a drawing of the street.", "A small change\n\nThe drawing revealed that the blue pane would face the sea. Mina cut the glass carefully. When the window was installed, the whole street looked different for a few minutes each morning.", "Reading note\n\nA short story can leave important information unstated. Track the setting, the change, and the decision that connects them. Your interpretation should still be anchored in the text."]},
    {"slug": "study-skills-for-independent-readers", "title": "Study Skills for Independent Readers", "author": "IELTS-Coach editorial team", "description": "An original booklet on choosing a reading goal, taking notes, and returning to evidence.", "category": "General English learning", "difficulty": "foundation", "pages": ["Study Skills for Independent Readers\n\nIndependent reading works best when the reader decides what to notice. A simple purpose is enough: follow the argument, learn a process, or enjoy a story.", "Before reading\n\nPreview the title and headings. Predict two questions. Do not look up every unfamiliar word before the first read; that can break the shape of the text.", "During reading\n\nMark only ideas you expect to revisit. Write a short note beside a page rather than copying a whole paragraph. Your note should help you remember why the page matters.", "After reading\n\nReturn to one difficult section and explain it in your own words. Then record one useful word with its sentence. Review should change understanding, not just create more marks."]},
    {"slug": "reading-research-methods", "title": "Reading Research Methods", "author": "IELTS-Coach editorial team", "description": "An original academic booklet introducing questions, variables, observation, and cautious conclusions.", "category": "Academic reading", "difficulty": "advanced", "pages": ["Reading Research Methods\n\nResearch begins with a question that can be investigated. A broad interest becomes useful when it is narrowed to a population, context, or observable change.", "Observation and variables\n\nAn observation records what happened. A variable is a feature that can differ. Confusing an association with a cause is a common reading error, so check what the evidence can actually show.", "Methods\n\nA survey, interview, experiment, or document study answers different questions. The method is part of the evidence; it tells the reader what was measured and what was left outside the study.", "Cautious conclusions\n\nA strong conclusion is proportional to the evidence. Words such as may, suggests, and within this sample are not weakness when they accurately limit a claim."]},
    {"slug": "classic-reading-companion", "title": "Classic Reading Companion", "author": "IELTS-Coach editorial team", "description": "An original companion for approaching older English prose without copying a protected edition.", "category": "Classic English literature", "difficulty": "advanced", "pages": ["Classic Reading Companion\n\nOlder prose may use unfamiliar vocabulary, longer sentences, and social references. Read for relationships and actions first; then return to details that change the scene.", "Voice and viewpoint\n\nAsk who is telling the story and what that person can know. A confident narrator is not always a reliable narrator. Notice where the language shows judgement.", "Context without overreach\n\nHistorical context can clarify a reference, but it should not replace the words on the page. Separate what the passage states from what a reader infers.", "A useful routine\n\nRead a page once for movement. Read it again for one sentence that carries the mood or argument. Save that sentence with a short personal note, not a claim about the whole work."]},
    {"slug": "ielts-reading-strategies", "title": "IELTS Reading Strategies", "author": "IELTS-Coach editorial team", "description": "An original coaching booklet on locating evidence, paraphrase, and careful answer checking.", "category": "IELTS preparation", "difficulty": "intermediate", "pages": ["IELTS Reading Strategies\n\nThis original booklet is coaching material, not an official IELTS test or score conversion. The goal is to make your reading decisions visible.", "Locate before you infer\n\nUse names, numbers, unusual terms, and paragraph purpose to locate a likely area. Then read around the match. A single matching word is not enough evidence.", "Paraphrase\n\nQuestions often change the wording of a passage. Compare meaning, grammatical role, and scope. A synonym can still be wrong if it makes the statement broader or narrower.", "Check the answer\n\nAsk whether the answer is supported, contradicted, or simply absent. For completion tasks, check the word limit and grammar. Never turn a coaching attempt into an official score claim."]},
)

# These are original IELTS-Coach learning booklets. They are deliberately
# generated from source text at install time so the application never needs to
# download copyrighted course material or keep an opaque binary dependency.
STARTER_BOOKS = STARTER_BOOKS + (
    {"slug": "english-grammar-workshop", "title": "English Grammar Workshop", "author": "IELTS-Coach editorial team", "description": "An original, example-led grammar workshop for accurate independent study.", "category": "English grammar", "difficulty": "foundation", "pages": ["English Grammar Workshop\nTable of contents\n\n1. Building a clear sentence\n2. Time and aspect\n3. Complex sentences\n4. Editing for accuracy\n\nUse this booklet as a short reference. The examples are original coaching material, not an official IELTS test.", "Building a clear sentence\n\nA useful sentence has a subject, a verb, and a relationship that the reader can follow. Start with the main idea, then add the detail that changes its meaning. Read long sentences once for the main verb before checking every phrase.", "Time and aspect\n\nThe past simple reports a finished event. The present perfect connects an earlier event to now. Continuous forms emphasise an activity in progress. Choose the form that expresses the time relationship instead of copying a nearby time word.", "Complex sentences\n\nA dependent clause needs a main clause. Contrast, reason, condition, and time clauses make relationships explicit. Avoid joining every idea with and; choose a connector only when its meaning is true.", "Editing for accuracy\n\nRead a draft in four passes: verbs, subjects, articles, and punctuation. Change one pattern at a time. Keep a short example of each correction so the edit becomes a reusable study note."]},
    {"slug": "ielts-academic-reading-handbook", "title": "IELTS Academic Reading Handbook", "author": "IELTS-Coach editorial team", "description": "Original coaching chapters for locating evidence and checking academic reading answers.", "category": "IELTS Academic Reading", "difficulty": "intermediate", "pages": ["IELTS Academic Reading Handbook\nTable of contents\n\n1. Read the structure\n2. Locate evidence\n3. Track paraphrase\n4. Check scope\n5. Review decisions\n\nThis is original preparation material and does not reproduce official IELTS questions or scoring tables.", "Read the structure\n\nPreview the title, headings, and first sentences. Predict the role of each paragraph: definition, example, contrast, method, or conclusion. This map reduces random rereading without replacing close reading.", "Locate evidence\n\nNames, numbers, unusual terms, and paragraph purpose are useful anchors. After finding an anchor, read the surrounding sentences. A single matching word does not prove that an answer is supported.", "Track paraphrase\n\nCompare the meaning and scope of a question with the passage. A synonym may be too broad, too narrow, or grammatically different. Mark the exact phrase that supports your choice.", "Check scope\n\nDecide whether a statement is supported, contradicted, or absent. Watch words such as all, mainly, only, and likely. In review, explain the decision with evidence rather than a score label."]},
    {"slug": "ielts-general-reading-practice", "title": "IELTS General Training Reading Practice", "author": "IELTS-Coach editorial team", "description": "Original everyday-text reading practice for notices, workplace documents, and longer passages.", "category": "IELTS General Training Reading", "difficulty": "intermediate", "pages": ["IELTS General Training Reading Practice\nTable of contents\n\n1. Notices and instructions\n2. Workplace information\n3. Everyday comparison\n4. Longer factual texts\n\nThe texts and tasks in this booklet are original and for coaching practice only.", "Notices and instructions\n\nRead the purpose before the details. A notice may tell readers what changed, who is affected, and what action is required. Separate a deadline from a background explanation.", "Workplace information\n\nForms, emails, and schedules often distribute one answer across a heading and a detail. Check the person, date, location, and condition together before selecting an answer.", "Everyday comparison\n\nWhen two services or options are compared, make a small table of features. Words such as included, extra, refundable, and available change the practical meaning of a sentence.", "Longer factual texts\n\nFor a longer text, keep a one-line purpose for each paragraph. Return to the paragraph that matches the question and read enough context to avoid a tempting but incomplete match."]},
    {"slug": "vocabulary-builder-in-context", "title": "Vocabulary Builder in Context", "author": "IELTS-Coach editorial team", "description": "An original vocabulary course on collocations, word families, and durable review.", "category": "IELTS vocabulary", "difficulty": "intermediate", "pages": ["Vocabulary Builder in Context\nTable of contents\n\n1. Learn a phrase, not a list\n2. Infer meaning carefully\n3. Build word families\n4. Review with retrieval\n\nSave only words that you can connect to a real reading, listening, speaking, or writing purpose.", "Learn a phrase, not a list\n\nA word becomes more useful when it travels with a collocation and an example. Record the phrase, its meaning in context, and a sentence you could honestly use.", "Infer meaning carefully\n\nDefinitions, examples, contrast markers, and repeated ideas provide clues. Treat an inference as a hypothesis until the rest of the paragraph supports it. Do not assume a familiar meaning fits every context.", "Build word families\n\nNotice how a root changes across noun, verb, adjective, and adverb forms. Check spelling, stress, and grammar together. A related word is not automatically interchangeable with its family members.", "Review with retrieval\n\nHide the definition and recall it from the phrase. Then produce a new sentence and check the register. Short, spaced retrieval beats copying a long vocabulary list without testing memory."]},
    {"slug": "speaking-conversation-studio", "title": "English Speaking and Conversation Studio", "author": "IELTS-Coach editorial team", "description": "Original speaking routines for clearer answers, turn-taking, and confident conversation.", "category": "English speaking", "difficulty": "intermediate", "pages": ["English Speaking and Conversation Studio\nTable of contents\n\n1. Build a useful answer\n2. Extend with reasons and examples\n3. Manage a conversation\n4. Repair and reflect\n\nThe aim is communicative practice. It is not an official speaking score or examiner report.", "Build a useful answer\n\nAnswer the question first. Add one reason, one concrete example, and a short result or reflection. This structure keeps a response relevant while leaving room for natural language.", "Extend with reasons and examples\n\nUse because, for example, and as a result to make relationships clear. Specific details are easier to understand than a string of general adjectives. Pause briefly instead of filling every gap.", "Manage a conversation\n\nShow that you are listening by acknowledging, asking a focused follow-up, or connecting to the previous point. Disagreement can be polite and precise: I see that point, but my experience is different because…", "Repair and reflect\n\nIf a word disappears, describe the idea, use a simpler term, and continue. After practice, note one clear strength and one repair strategy. Reflection should lead to the next spoken attempt."]},
    {"slug": "academic-writing-foundations", "title": "Academic Writing Foundations", "author": "IELTS-Coach editorial team", "description": "Original chapters on planning, evidence, paragraphs, and revision for academic writing.", "category": "Academic writing", "difficulty": "intermediate", "pages": ["Academic Writing Foundations\nTable of contents\n\n1. Read the task\n2. Plan the position\n3. Build paragraphs\n4. Use evidence responsibly\n5. Revise for clarity\n\nThis original booklet teaches transferable writing decisions; it does not reproduce commercial course content.", "Read the task\n\nUnderline the topic, purpose, audience, and limits. A strong response answers the exact task rather than a nearby topic. Turn the task into a short checklist before drafting.", "Plan the position\n\nChoose a position that can be explained with two or three reasons. Order ideas from broad to specific or from cause to effect. A plan protects coherence when the writing becomes more detailed.", "Build paragraphs\n\nOpen with a controlling idea. Follow it with explanation, an example, or evidence, then link back to the paragraph purpose. Each paragraph should make one main contribution to the whole response.", "Use evidence responsibly\n\nDistinguish observation, example, and source-based evidence. Do not invent precise statistics to sound academic. If the evidence is limited, use careful language such as may, suggests, or in this example.", "Revise for clarity\n\nFirst check meaning and paragraph order. Then check sentence boundaries, verbs, articles, and word choice. Read the final version aloud quietly; awkward pauses often reveal a missing connection."]},
    {"slug": "general-training-writing-guide", "title": "General Training Writing Guide", "author": "IELTS-Coach editorial team", "description": "Original letter-writing and practical response guidance for General Training learners.", "category": "General Training Writing", "difficulty": "intermediate", "pages": ["General Training Writing Guide\nTable of contents\n\n1. Understand the relationship\n2. Organise a letter\n3. Choose an appropriate tone\n4. Review the request\n\nThe examples are original learning material and are not official IELTS tasks or score descriptors.", "Understand the relationship\n\nBefore writing, identify who will read the letter and why. A friend, manager, service team, and public organisation expect different levels of formality and different kinds of detail.", "Organise a letter\n\nCover every requested point. Use a short opening purpose, one paragraph for each major idea, and a closing action or expectation. Headings are not always needed, but clear paragraphing is.", "Choose an appropriate tone\n\nFormal does not mean complicated. Use respectful, direct language and avoid slang when the relationship requires distance. A friendly letter can still be organised and specific.", "Review the request\n\nCheck that the response completes every bullet, uses accurate names and dates, and asks for the next step clearly. Remove memorised phrases that do not fit the situation."]},
    {"slug": "listening-strategies-lab", "title": "Listening Strategies Lab", "author": "IELTS-Coach editorial team", "description": "Original listening routines for prediction, attention shifts, and evidence-based review.", "category": "Listening strategies", "difficulty": "intermediate", "pages": ["Listening Strategies Lab\nTable of contents\n\n1. Predict the listening path\n2. Follow signposts\n3. Protect spelling and limits\n4. Review the evidence\n\nUse this as independent practice guidance. It is not an official listening test or answer key.", "Predict the listening path\n\nRead the prompt for grammar, topic, and likely answer type. Predict a place, number, name, or reason. Prediction guides attention; it does not mean forcing the audio to match your guess.", "Follow signposts\n\nSpeakers signal movement with phrases such as however, moving on, the main reason, and finally. Listen for change, correction, and emphasis rather than trying to remember every word.", "Protect spelling and limits\n\nWrite the answer as you hear it, then check spelling, singular or plural form, and the permitted number of words. A correct idea can still fail a strict completion requirement.", "Review the evidence\n\nReplay a short segment with a clear question: where did the answer appear, what paraphrase was used, and what distracted you? Review one listening decision at a time."]},
    {"slug": "common-english-mistakes", "title": "Common English Mistakes", "author": "IELTS-Coach editorial team", "description": "Original editing practice for frequent grammar, word choice, and cohesion problems.", "category": "Common English mistakes", "difficulty": "foundation", "pages": ["Common English Mistakes\nTable of contents\n\n1. Sentence boundaries\n2. Agreement and articles\n3. Word choice and collocation\n4. Cohesion without repetition\n\nKeep a personal error pattern, not a list of embarrassing sentences. The goal is a reliable correction routine.", "Sentence boundaries\n\nA complete sentence has a main clause. A fragment may begin with because, although, or while and never complete its thought. A comma splice joins two independent clauses without a suitable connector or full stop.", "Agreement and articles\n\nFind the real subject before choosing a singular or plural verb. Use articles when the reader needs to know whether a noun is specific, general, countable, or already mentioned.", "Word choice and collocation\n\nA dictionary synonym may not fit the grammar or register. Check what words commonly occur together and whether the phrase expresses the intended relationship.", "Cohesion without repetition\n\nRepeat a key term when it protects meaning, then vary the surrounding structure. Pronouns and connectors should clarify a relationship, not make the reader guess what they refer to."]},
    {"slug": "english-short-stories-collection", "title": "English Short Stories Collection", "author": "IELTS-Coach editorial team", "description": "An original collection of short, accessible stories with reading prompts and reflection notes.", "category": "English short stories", "difficulty": "intermediate", "pages": ["English Short Stories Collection\nTable of contents\n\n1. The Borrowed Map\n2. The Quiet Platform\n3. A Note in the Garden\n4. Story reflection\n\nThese stories are original IELTS-Coach text for independent reading. Read for meaning first; then notice the choices that shape each story.", "The Borrowed Map\n\nNadia found a map inside a second-hand atlas. One path was drawn in blue and ended at a hill outside town. She followed it on Saturday and found a bench with a view of the river. The map did not reveal treasure, but it gave her a new route home.", "The Quiet Platform\n\nAt six each morning, Arun waited on the quiet platform with a notebook. He wrote one sentence about the people who passed. One day a woman read a sentence over his shoulder and added a better ending. They began exchanging sentences before the train arrived.", "A Note in the Garden\n\nA small note asked the gardener to leave the gate open for one evening. Instead of ignoring it, she asked the neighbours. They discovered that an elderly resident wanted to see the jasmine after sunset. The garden became a shared place for an hour.", "Story reflection\n\nFor each story, identify the setting, the change, and the decision that connects them. Support an interpretation with a detail from the text. A good reading note is brief, specific, and honest about uncertainty."]},
)

# Phase 05 original handbook.  It is intentionally a compact, chapter-based
# resource and uses the same shared-book seeding path as the existing library.
STARTER_BOOKS = STARTER_BOOKS + (
    {"slug": "english-phonetics-pronunciation-handbook", "title": "English Phonetics and Pronunciation", "author": "IELTS-Coach editorial team", "description": "An original 44-sound British English classroom handbook with IPA, Roman Urdu guidance, examples, practice sentences, and review activities.", "category": "Pronunciation", "difficulty": "foundation", "pages": [
        "English Phonetics and Pronunciation\nIELTS-Coach Learning Handbook\nTraditional British English classroom inventory\nOriginal project-owned educational content",
        "Contents\n\n1. How to use this handbook\n2. Consonants\n3. Short vowels\n4. Long vowels\n5. Diphthongs\n6. Minimal comparisons\n7. Practice and review\n8. Glossary and answers",
        "How to use this handbook\n\nIPA symbols are teaching labels, not pronunciation scores. Read the English explanation, read the Roman Urdu prompt, listen to example words, and say the practice sentence. English sound inventories vary by accent; this handbook uses a conventional British classroom inventory. No anatomy illustrations are used.",
        "Consonants: /p/ /b/ /t/ /d/ /k/ /g/ /f/ /v/ /θ/ /ð/ /s/ /z/\n\nUse pairs such as pen/baby, tea/day, key/go, fine/very, think/this, and see/zoo. Compare the two sounds only as a listening practice. Spelling is a clue, not a guarantee. Roman Urdu tip: awaaz ko pehle aahista lafz mein sunain, phir poora lafz bolain.",
        "Consonants: /ʃ/ /ʒ/ /h/ /tʃ/ /dʒ/ /m/ /n/ /ŋ/ /l/ /r/ /j/ /w/\n\nExamples include she, vision, house, chair, job, me, name, sing, light, red, yes, and we. Make a three-word sentence with one target sound. If a transcript is available, it can show words and timing; it does not prove phoneme correctness.",
        "Short vowels: /ɪ/ /e/ /æ/ /ɒ/ /ʌ/ /ʊ/ /ə/\n\nPractise sit, bed, cat, hot, cup, book, and about. Contrast short vowels with a clear word pair, then use the sound in a sentence. Roman Urdu tip: chhoti vowel ko kheenchne ke bajaye mukhtasar aur saaf bolain; har lafz ko apne context mein yaad karain.",
        "Long vowels: /iː/ /ɑː/ /ɔː/ /uː/ /ɜː/\n\nPractise see, car, thought, food, and bird. A long vowel is a teaching description of duration and quality, not permission to exaggerate it. Read the example words at normal speed after one slow repetition.",
        "Diphthongs: /eɪ/ /aɪ/ /ɔɪ/ /əʊ/ /aʊ/ /ɪə/ /eə/ /ʊə/\n\nPractise day, my, boy, go, now, near, air, and tour. Notice the movement between two positions in the sound. Do not treat an accent difference as an error by default; use intelligibility and repeatable evidence as your practice goals.",
        "Practice sentences\n\nThe three students think carefully.\nThe green bird waits near the old road.\nA young learner reads a clear example aloud.\n\nRead once for meaning, once slowly for the target sound, and once naturally. Record yourself only with permission and keep the recording private.",
        "Minimal comparisons\n\nCompare /θ/ and /ð/ in think and this, /p/ and /b/ in pen and Ben, /s/ and /z/ in sip and zip, /ɪ/ and /iː/ in sit and seat, and /ʊ/ and /uː/ in full and fool. The point is to hear and practise a contrast, not to assign a personal score.",
        "Review activities\n\nChoose five sounds and write one example word for each. Read three practice sentences. Circle the spelling that helped you and mark one word where spelling did not predict the sound. Complete the website quiz for the selected lesson, then review every explanation before trying again.",
        "Glossary and answer guidance\n\nIPA: a shared symbol system for representing speech sounds. Consonant: a sound made with a narrowing or closure. Vowel: a sound made with an open vocal tract. Diphthong: a vowel movement within one syllable. Schwa: the /ə/ symbol used in many unstressed syllables. Quiz answers are shown after deterministic grading; quiz accuracy is not an IELTS band or pronunciation correctness score.",
    ]},
)


def storage_root() -> Path:
    configured = Path(get_settings().library_storage_directory)
    root = configured if configured.is_absolute() else Path(__file__).resolve().parents[3] / configured
    root.mkdir(parents=True, exist_ok=True)
    return root.resolve()


def _safe_path(storage_key: str) -> Path:
    root = storage_root()
    candidate = (root / Path(storage_key)).resolve()
    if candidate != root and root not in candidate.parents:
        raise ValueError("Invalid library storage path")
    return candidate


def _escape_pdf(text: str) -> str:
    return text.encode("ascii", "replace").decode("ascii").replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def build_original_pdf(pages: list[str]) -> bytes:
    """Create readable, wrapped original booklet pages with IPA-capable font."""
    output = BytesIO()
    pdf = canvas.Canvas(output, pagesize=A4)
    font_name = "Helvetica"
    for candidate in (Path("C:/Windows/Fonts/arial.ttf"), Path("C:/Windows/Fonts/DejaVuSans.ttf"), Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")):
        if candidate.exists():
            try:
                pdfmetrics.registerFont(TTFont("IELTSUnicode", str(candidate)))
                font_name = "IELTSUnicode"
                break
            except (OSError, ValueError):
                continue
    width, height = A4
    for page_number, page in enumerate(pages, 1):
        text = pdf.beginText(48, height - 58)
        text.setFont(font_name, 17)
        lines_written = 0
        for raw_line in (page.splitlines() or [""]):
            line = raw_line.strip()
            size = 17 if lines_written == 0 else 10.5
            text.setFont(font_name, size)
            words = line.split() or [""]
            current = ""
            for word in words:
                candidate = f"{current} {word}".strip()
                if current and pdfmetrics.stringWidth(candidate, font_name, size) > width - 96:
                    text.textLine(current)
                    lines_written += 1
                    current = word
                else:
                    current = candidate
            text.textLine(current)
            lines_written += 1
        text.setFont(font_name, 8)
        text.textLine("")
        text.textLine(f"IELTS-Coach original learning content  ·  Page {page_number}")
        pdf.drawText(text)
        pdf.showPage()
    pdf.save()
    return output.getvalue()


def ensure_starter_pdf(book: dict[str, object]) -> tuple[str, int]:
    storage_key = f"shared/{book['slug']}.pdf"
    path = _safe_path(storage_key)
    expected_pages = len(book["pages"])
    needs_repair = not path.exists()
    if path.exists():
        try:
            needs_repair = validate_pdf(path.read_bytes(), get_settings().library_max_upload_bytes) != expected_pages
        except (OSError, ValueError):
            needs_repair = True
    if needs_repair:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(build_original_pdf(list(book["pages"])))
    return storage_key, path.stat().st_size


def validate_pdf(data: bytes, max_bytes: int) -> int:
    if len(data) == 0 or len(data) > max_bytes:
        raise ValueError("PDF exceeds the configured size limit or is empty")
    if not data.startswith(b"%PDF-") or b"%%EOF" not in data[-2_000:]:
        raise ValueError("The upload is not a complete PDF file")
    if b"/Encrypt" in data:
        raise ValueError("Password-protected PDFs are not supported")
    page_count = len(re.findall(rb"/Type\s*/Page(?:\s|/|>)", data))
    if page_count < 1 or page_count > 2_000:
        raise ValueError("The PDF has no supported page structure")
    return page_count


def save_private_pdf(user_id: int, data: bytes) -> tuple[str, int]:
    storage_key = f"private/{user_id}/{uuid4().hex}.pdf"
    path = _safe_path(storage_key)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return storage_key, len(data)


def read_storage(storage_key: str) -> Path:
    path = _safe_path(storage_key)
    if not path.is_file():
        raise FileNotFoundError("Library file is unavailable")
    return path


# Keep the historical import path stable while routing shared-book generation
# through the wrapped ReportLab implementation.
from app.services.library_pdf_generator import (  # noqa: E402
    STARTER_BOOKS as _REBUILT_STARTER_BOOKS,
    build_book_pdf,
    build_original_pdf as _build_wrapped_compatibility_pdf,
    ensure_starter_pdf as _ensure_rebuilt_starter_pdf,
    read_storage as _read_rebuilt_storage,
    save_private_pdf as _save_rebuilt_private_pdf,
    validate_pdf as _validate_rebuilt_pdf,
)

STARTER_BOOKS = _REBUILT_STARTER_BOOKS
build_original_pdf = _build_wrapped_compatibility_pdf
read_storage = _read_rebuilt_storage
save_private_pdf = _save_rebuilt_private_pdf
validate_pdf = _validate_rebuilt_pdf


def ensure_starter_pdf(book: dict[str, object]) -> tuple[str, int]:
    """Compatibility wrapper that keeps the historical path seam testable."""
    return _ensure_rebuilt_starter_pdf(book, path_resolver=_safe_path)
