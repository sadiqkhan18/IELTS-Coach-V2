"""Wrapped, paginated PDF generation for the shared Digital Library."""

from __future__ import annotations

from io import BytesIO
from pathlib import Path
import re
import shutil
from datetime import datetime, timezone
from typing import Any

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen import canvas
from reportlab.platypus import BaseDocTemplate, Flowable, Frame, PageBreak, PageTemplate, Paragraph
from reportlab.platypus.tableofcontents import TableOfContents

from app.config import get_settings
from app.services.library_content import ALL_BOOKS

PAGE_WIDTH, PAGE_HEIGHT = A4
BODY_MARGIN = 18 * mm
BACKUP_DIRECTORY = "backups"
REBUILD_MINIMUM_PAGES = 12
REBUILD_VERSION = "IELTS-Coach Library Content Rebuild 2026"


def _legacy_pages(definition: dict[str, Any]) -> list[str]:
    chapters = list(definition["chapters"])
    pages = [f"{definition['title']}\n{definition['subtitle']}\n{definition['author']}\n{REBUILD_VERSION}"]
    pages.append("Table of contents\n\n" + "\n".join(f"{index}. {item['title']}" for index, item in enumerate(chapters, 1)))
    pages.extend(
        f"{item['title']}\n\n{item['lesson']}\n\nWorked example: {item['example']}\n\nTry it: {item['practice']}\n\nSuggested answer: {item['answer']}\n\nStudy tip: {item['tip']}"
        for item in chapters
    )
    pages.extend([
        "Revision checklist\n\nReturn to the chapters and write one decision you can now make more confidently. Check the example, complete the practice prompt without looking at the suggested answer, and record one question for your next session.",
        "Study record\n\nDate: ____________________\n\nWhat I practised: ________________________________________________\n\nOne useful correction or strategy: ________________________________\n\nNext action: _____________________________________________________",
    ])
    return pages


STARTER_BOOKS = tuple({**definition, "pages": _legacy_pages(definition)} for definition in ALL_BOOKS)


def _cover_lines(text: str, font_size: float, max_width: float) -> list[str]:
    lines: list[str] = []
    current = ""
    for word in text.split():
        candidate = f"{current} {word}".strip()
        if current and stringWidth(candidate, "Helvetica-Bold", font_size) > max_width:
            lines.append(current)
            current = word
        else:
            current = candidate
    return lines + ([current] if current else [])


class CoverPage(Flowable):
    def __init__(self, definition: dict[str, Any], palette: tuple[str, str, str]) -> None:
        super().__init__()
        self.definition = definition
        self.palette = palette

    def wrap(self, width: float, height: float) -> tuple[float, float]:
        return width, height

    def draw(self) -> None:
        pdf = self.canv
        primary, secondary, accent = self.palette
        pdf.saveState()
        pdf.setFillColor(colors.HexColor(primary)); pdf.rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT, fill=1, stroke=0)
        pdf.setFillColor(colors.HexColor(secondary)); pdf.circle(PAGE_WIDTH - 34 * mm, PAGE_HEIGHT - 36 * mm, 29 * mm, fill=1, stroke=0)
        pdf.setFillColor(colors.HexColor(accent)); pdf.circle(31 * mm, 31 * mm, 17 * mm, fill=1, stroke=0)
        pdf.setStrokeColor(colors.Color(1, 1, 1, alpha=0.28)); pdf.setLineWidth(1.2)
        for offset in (0, 10, 20):
            pdf.arc(14 * mm + offset, 22 * mm + offset, 108 * mm + offset, 116 * mm + offset, 20, 150)
        pdf.setFillColor(colors.white); pdf.setFont("Helvetica-Bold", 10)
        pdf.drawString(22 * mm, PAGE_HEIGHT - 24 * mm, "IELTS-COACH  /  ORIGINAL LEARNING BOOKLET")
        pdf.setFont("Helvetica-Bold", 30); y = PAGE_HEIGHT - 91 * mm
        for line in _cover_lines(str(self.definition["title"]), 30, PAGE_WIDTH - 44 * mm):
            pdf.drawString(22 * mm, y, line); y -= 13 * mm
        pdf.setFont("Helvetica", 14); y -= 5 * mm
        for line in _cover_lines(str(self.definition["subtitle"]), 14, PAGE_WIDTH - 50 * mm):
            pdf.drawString(22 * mm, y, line); y -= 7 * mm
        pdf.setFillColor(colors.HexColor(accent)); pdf.setFont("Helvetica-Bold", 11)
        pdf.drawString(22 * mm, 52 * mm, str(self.definition["category"]).upper())
        pdf.setFillColor(colors.white); pdf.setFont("Helvetica", 11)
        pdf.drawString(22 * mm, 43 * mm, str(self.definition["author"]))
        pdf.drawRightString(PAGE_WIDTH - 22 * mm, 22 * mm, "Original application content · 2026")
        pdf.restoreState()


class LibraryDocTemplate(BaseDocTemplate):
    def __init__(self, output: BytesIO, definition: dict[str, Any]) -> None:
        self.definition = definition
        frame = Frame(BODY_MARGIN, BODY_MARGIN + 5 * mm, PAGE_WIDTH - 2 * BODY_MARGIN, PAGE_HEIGHT - 2 * BODY_MARGIN - 10 * mm, id="body")
        super().__init__(output, pagesize=A4, leftMargin=BODY_MARGIN, rightMargin=BODY_MARGIN, topMargin=BODY_MARGIN, bottomMargin=BODY_MARGIN)
        self.addPageTemplates([PageTemplate(id="library", frames=[frame], onPage=self._draw_header_footer)])

    def _draw_header_footer(self, pdf: canvas.Canvas, doc: BaseDocTemplate) -> None:
        if doc.page <= 1:
            return
        pdf.saveState(); pdf.setStrokeColor(colors.HexColor("#D8E3DF")); pdf.setLineWidth(0.5)
        pdf.line(BODY_MARGIN, PAGE_HEIGHT - 12 * mm, PAGE_WIDTH - BODY_MARGIN, PAGE_HEIGHT - 12 * mm)
        pdf.setFillColor(colors.HexColor("#536863")); pdf.setFont("Helvetica", 8)
        pdf.drawString(BODY_MARGIN, PAGE_HEIGHT - 9 * mm, str(self.definition["title"]))
        pdf.drawRightString(PAGE_WIDTH - BODY_MARGIN, 10 * mm, f"Page {doc.page}"); pdf.restoreState()

    def afterFlowable(self, flowable: Flowable) -> None:
        if not isinstance(flowable, Paragraph) or flowable.style.name != "ChapterTitle":
            return
        key = f"chapter-{flowable.getPlainText()}"
        self.canv.bookmarkPage(key); self.canv.addOutlineEntry(flowable.getPlainText(), key, level=0, closed=False)
        self.notify("TOCEntry", (0, flowable.getPlainText(), self.page))


def _styles() -> dict[str, ParagraphStyle]:
    base = getSampleStyleSheet()
    return {
        "toc": ParagraphStyle("TocEntry", parent=base["BodyText"], fontName="Helvetica", fontSize=11, leading=16, textColor=colors.HexColor("#173A32"), spaceAfter=5),
        "title": ParagraphStyle("BookTitle", parent=base["Title"], fontName="Helvetica-Bold", fontSize=24, leading=29, textColor=colors.HexColor("#123C34"), spaceAfter=5),
        "subtitle": ParagraphStyle("BookSubtitle", parent=base["Normal"], fontName="Helvetica", fontSize=11, leading=15, textColor=colors.HexColor("#536863"), spaceAfter=15),
        "chapter": ParagraphStyle("ChapterTitle", parent=base["Heading1"], fontName="Helvetica-Bold", fontSize=19, leading=24, textColor=colors.HexColor("#123C34"), spaceBefore=5, spaceAfter=11, keepWithNext=True),
        "label": ParagraphStyle("SectionLabel", parent=base["Heading3"], fontName="Helvetica-Bold", fontSize=9, leading=12, textColor=colors.HexColor("#147357"), spaceBefore=8, spaceAfter=3, keepWithNext=True),
        "body": ParagraphStyle("BookBody", parent=base["BodyText"], fontName="Helvetica", fontSize=10.5, leading=16, textColor=colors.HexColor("#20342F"), spaceAfter=9),
        "callout": ParagraphStyle("Callout", parent=base["BodyText"], fontName="Helvetica-Oblique", fontSize=10.5, leading=15, leftIndent=10, rightIndent=10, borderPadding=8, backColor=colors.HexColor("#F0F6F2"), borderColor=colors.HexColor("#CFE3D8"), borderWidth=0.6, borderRadius=5, spaceAfter=8),
        "footer": ParagraphStyle("Footer", parent=base["BodyText"], fontName="Helvetica", fontSize=9, leading=13, textColor=colors.HexColor("#536863"), spaceBefore=8),
    }


def _palette(index: int) -> tuple[str, str, str]:
    palettes = (("#123C34", "#1B6A55", "#E6C978"), ("#173B58", "#2E7696", "#F0C878"), ("#4B2B4B", "#8A4B70", "#E9B6A4"), ("#243B53", "#486581", "#F2CC8F"), ("#324A3E", "#5E806B", "#D8C27A"), ("#38304A", "#6B5B95", "#E5B8A5"))
    return palettes[index % len(palettes)]


def _transfer_paragraph(definition: dict[str, Any], item: dict[str, str]) -> str:
    category = str(definition["category"]).lower()
    if "grammar" in category or "mistake" in category:
        return f"Apply this rule by finding one sentence in your own draft that has the same decision point as the chapter. Copy only the necessary context, identify the subject, time, article, connector, or phrase that controls the choice, and write a corrected version. Then create a second sentence with a different meaning. If both sentences remain accurate, the rule is becoming usable rather than staying as a definition. Keep the pair in your error notebook and review it before the next practice session."
    if "vocabulary" in category:
        return f"Transfer this word-learning decision to a real source. Choose one sentence from a reading, lecture, conversation, or draft; underline the context clue; and write a concise meaning in your own words. Add the word class, one natural partner, and a new sentence that is true about your life or study. Finally, check whether the word's strength and register fit the new sentence. This protects you from memorising a definition that cannot be used."
    if "speaking" in category:
        return "Use the chapter in a one-minute response. Answer the question directly, add one reason or example, and listen back for the relationship you intended. Mark one moment where a listener could need more detail and one moment where a shorter sentence would be clearer. Repeat the answer with one deliberate change. The aim is not a perfect performance; it is evidence that one speaking decision became easier to control."
    if "listening" in category:
        return "Apply the strategy to a short audio segment or read-aloud practice. Before listening, write the likely answer type and one uncertainty. During the segment, record only the change, number, or relationship that matters. Afterwards, point to the exact spoken clue that supports your answer and note any distractor. A review is complete when it gives you one action for the next recording, not merely a corrected answer."
    if "story" in category:
        return "Return to the story and choose one detail that carries more meaning than its surface action. Write the event in your own words, name the vocabulary clue that helped you, and explain how the detail changes the character's situation. Then make one cautious interpretation and support it with the text. This keeps a reading response anchored while still allowing a personal reaction."
    return "Transfer the chapter to a fresh text or draft. First state the chapter's main decision in your own words. Next locate one sentence, claim, or example where that decision matters and explain the evidence that supports your choice. Change one condition—audience, time, method, or purpose—and check whether your conclusion changes. Finish with a single sentence you can use in your next study session."


def build_book_pdf(definition: dict[str, Any]) -> bytes:
    output = BytesIO(); doc = LibraryDocTemplate(output, definition); styles = _styles(); toc = TableOfContents(); toc.levelStyles = [styles["toc"]]
    index = next((number for number, item in enumerate(STARTER_BOOKS) if item["slug"] == definition["slug"]), 0)
    story: list[Flowable] = [CoverPage(definition, _palette(index)), PageBreak(), Paragraph("Table of contents", styles["title"]), Paragraph(str(definition["description"]), styles["subtitle"]), toc, PageBreak()]
    chapters = list(definition["chapters"])
    for number, item in enumerate(chapters):
        story.extend([Paragraph(f"{number + 1}. {item['title']}", styles["chapter"]), Paragraph(item["lesson"], styles["body"]), Paragraph("Worked example", styles["label"]), Paragraph(item["example"], styles["callout"]), Paragraph("Try it", styles["label"]), Paragraph(item["practice"], styles["body"]), Paragraph(f"<b>Suggested answer:</b> {item['answer']}", styles["body"]), Paragraph(f"<b>Study tip:</b> {item['tip']}", styles["footer"]), Paragraph("Apply it", styles["label"]), Paragraph(_transfer_paragraph(definition, item), styles["body"])])
        if number != len(chapters) - 1:
            story.append(PageBreak())
    story.extend([
        PageBreak(),
        Paragraph("Revision checklist", styles["chapter"]),
        Paragraph("Return to the chapters and write one decision you can now make more confidently. Check the example, complete the practice prompt without looking at the suggested answer, and record one question for your next session.", styles["body"]),
        PageBreak(),
        Paragraph("Study record", styles["chapter"]),
        Paragraph("Date: ____________________<br/><br/>What I practised: ________________________________________________<br/><br/>One useful correction or strategy: ________________________________<br/><br/>Next action: _____________________________________________________", styles["body"]),
    ])
    doc.multiBuild(story)
    return output.getvalue()


def validate_pdf(data: bytes, max_bytes: int) -> int:
    if len(data) == 0 or len(data) > max_bytes or not data.startswith(b"%PDF-") or b"%%EOF" not in data[-2_000:]:
        raise ValueError("The upload is not a complete supported PDF file")
    if b"/Encrypt" in data:
        raise ValueError("Password-protected PDFs are not supported")
    page_count = len(re.findall(rb"/Type\s*/Page(?:\s|/|>)", data))
    if page_count < 1 or page_count > 2_000:
        raise ValueError("The PDF has no supported page structure")
    return page_count


def build_original_pdf(pages: list[str]) -> bytes:
    """Compatibility helper: create one wrapped page per supplied string."""
    output = BytesIO(); pdf = canvas.Canvas(output, pagesize=A4, pageCompression=1); pdf.setTitle("IELTS-Coach compatibility booklet")
    for page_text in pages:
        y = PAGE_HEIGHT - BODY_MARGIN; pdf.setFont("Helvetica-Bold", 16)
        for raw_line in page_text.replace("\t", " ").splitlines() or [""]:
            words = raw_line.split(); line = ""
            for word in words:
                candidate = f"{line} {word}".strip()
                if line and stringWidth(candidate, "Helvetica", 10.5) > PAGE_WIDTH - 2 * BODY_MARGIN:
                    pdf.setFont("Helvetica", 10.5); pdf.drawString(BODY_MARGIN, y, line); y -= 4.5 * mm; line = word
                else:
                    line = candidate
            pdf.setFont("Helvetica", 10.5); pdf.drawString(BODY_MARGIN, y, line[:180]); y -= 4.5 * mm
        pdf.showPage()
    pdf.save(); return output.getvalue()


def storage_root() -> Path:
    configured = Path(get_settings().library_storage_directory)
    root = configured if configured.is_absolute() else Path(__file__).resolve().parents[3] / configured
    root.mkdir(parents=True, exist_ok=True); return root.resolve()


def _safe_path(storage_key: str) -> Path:
    root = storage_root(); candidate = (root / Path(storage_key)).resolve()
    if candidate != root and root not in candidate.parents:
        raise ValueError("Invalid library storage path")
    return candidate


def _backup_existing(path: Path, slug: str) -> None:
    if not path.exists():
        return
    # Resolve backups from the actual shared-PDF location. This keeps the
    # repair path isolated when a caller supplies a test or alternate resolver
    # and avoids routing an already-resolved file back through global storage.
    storage_parent = path.parent.parent if path.parent.name == "shared" else path.parent
    backup_root = storage_parent / BACKUP_DIRECTORY / f"rebuild-{datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S')}"; backup_root.mkdir(parents=True, exist_ok=True)
    target = backup_root / f"{slug}.pdf"
    if not target.exists():
        shutil.copy2(path, target)


def ensure_starter_pdf(book: dict[str, Any], path_resolver: Any = None) -> tuple[str, int]:
    storage_key = f"shared/{book['slug']}.pdf"; path = (path_resolver or _safe_path)(storage_key); rebuild = not path.exists()
    if path.exists():
        try:
            rebuild = validate_pdf(path.read_bytes(), get_settings().library_max_upload_bytes) < REBUILD_MINIMUM_PAGES
        except (OSError, ValueError):
            rebuild = True
    if rebuild:
        _backup_existing(path, str(book["slug"])); path.parent.mkdir(parents=True, exist_ok=True); path.write_bytes(build_book_pdf(book))
    return storage_key, path.stat().st_size


def read_storage(storage_key: str) -> Path:
    path = _safe_path(storage_key)
    if not path.is_file():
        raise FileNotFoundError("Library file is unavailable")
    return path


def save_private_pdf(user_id: int, data: bytes) -> tuple[str, int]:
    storage_key = f"private/{user_id}/{__import__('uuid').uuid4().hex}.pdf"; path = _safe_path(storage_key); path.parent.mkdir(parents=True, exist_ok=True); path.write_bytes(data)
    return storage_key, len(data)
