"""Build a readable final technical PDF from the checked-in Markdown report."""
from pathlib import Path
import re

from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import BaseDocTemplate, Frame, PageTemplate, Paragraph, PageBreak, Spacer
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase import pdfmetrics
from reportlab.lib import colors


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "docs" / "final" / "IELTS-Coach_V2_Final_Technical_Report.md"
TARGET = ROOT / "docs" / "final" / "IELTS-Coach_V2_Final_Technical_Report.pdf"


def clean(text: str) -> str:
    text = text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    text = re.sub(r"`([^`]+)`", r"<font name='Courier'>\1</font>", text)
    text = re.sub(r"\*\*([^*]+)\*\*", r"<b>\1</b>", text)
    text = re.sub(r"\*([^*]+)\*", r"<i>\1</i>", text)
    return text


class NumberedDocTemplate(BaseDocTemplate):
    def afterPage(self):
        pass


def footer(canvas, document):
    canvas.saveState()
    canvas.setStrokeColor(colors.HexColor("#d8e2df"))
    canvas.line(18 * mm, 15 * mm, 192 * mm, 15 * mm)
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(colors.HexColor("#52615d"))
    canvas.drawString(18 * mm, 10 * mm, "IELTS-Coach V2 · Final Technical Report")
    canvas.drawRightString(192 * mm, 10 * mm, f"Page {document.page}")
    canvas.restoreState()


def build():
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(name="CoverTitle", parent=styles["Title"], fontName="Helvetica-Bold", fontSize=25, leading=31, alignment=TA_CENTER, textColor=colors.HexColor("#173f3a"), spaceAfter=14))
    styles.add(ParagraphStyle(name="CoverSub", parent=styles["Normal"], fontSize=13, leading=19, alignment=TA_CENTER, textColor=colors.HexColor("#52615d"), spaceAfter=8))
    styles.add(ParagraphStyle(name="H1Final", parent=styles["Heading1"], fontSize=17, leading=21, textColor=colors.HexColor("#173f3a"), spaceBefore=14, spaceAfter=7, keepWithNext=True))
    styles.add(ParagraphStyle(name="H2Final", parent=styles["Heading2"], fontSize=12.5, leading=16, textColor=colors.HexColor("#0f766e"), spaceBefore=10, spaceAfter=5, keepWithNext=True))
    styles.add(ParagraphStyle(name="BodyFinal", parent=styles["BodyText"], fontSize=9.2, leading=13.2, spaceAfter=6, textColor=colors.HexColor("#1f2b29")))
    styles.add(ParagraphStyle(name="BulletFinal", parent=styles["BodyText"], fontSize=9.2, leading=13.2, leftIndent=13, firstLineIndent=-7, bulletIndent=4, spaceAfter=3, textColor=colors.HexColor("#1f2b29")))
    styles.add(ParagraphStyle(name="CodeFinal", parent=styles["Code"], fontName="Courier", fontSize=7.7, leading=10, leftIndent=12, backColor=colors.HexColor("#f1f6f5"), borderPadding=7, spaceBefore=4, spaceAfter=8))

    doc = NumberedDocTemplate(str(TARGET), pagesize=A4, rightMargin=18 * mm, leftMargin=18 * mm, topMargin=17 * mm, bottomMargin=20 * mm)
    frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="normal")
    doc.addPageTemplates([PageTemplate(id="main", frames=frame, onPage=footer)])

    lines = SOURCE.read_text(encoding="utf-8").splitlines()
    story = [Spacer(1, 35 * mm), Paragraph("IELTS-Coach V2", styles["CoverTitle"]), Paragraph("AI-Powered IELTS Preparation System", styles["CoverSub"]), Spacer(1, 12 * mm), Paragraph("Final Technical Report", styles["CoverSub"]), Spacer(1, 18 * mm), Paragraph("Author: Sadiq Ullah · Roll Number: 34", styles["CoverSub"]), Paragraph("Phase 08 · Final acceptance, documentation, and submission", styles["CoverSub"]), PageBreak()]
    code = False
    code_lines = []
    paragraph = []

    def flush_paragraph():
        nonlocal paragraph
        if paragraph:
            story.append(Paragraph(clean(" ".join(paragraph)), styles["BodyFinal"]))
            paragraph = []

    def flush_code():
        nonlocal code_lines
        if code_lines:
            story.append(Paragraph(clean("\n".join(code_lines)).replace("\n", "<br/>"), styles["CodeFinal"]))
            code_lines = []

    for line in lines:
        if line.strip() == "```":
            flush_paragraph()
            if code:
                flush_code()
            code = not code
            continue
        if code:
            code_lines.append(line)
            continue
        if not line.strip():
            flush_paragraph()
            continue
        if line.startswith("# "):
            flush_paragraph(); story.append(Paragraph(clean(line[2:]), styles["H1Final"])); continue
        if line.startswith("## "):
            flush_paragraph(); story.append(Paragraph(clean(line[3:]), styles["H2Final"])); continue
        if line.startswith("### "):
            flush_paragraph(); story.append(Paragraph(clean(line[4:]), styles["H2Final"])); continue
        if line.startswith("- "):
            flush_paragraph(); story.append(Paragraph(clean(line[2:]), styles["BulletFinal"], bulletText="•")); continue
        if re.match(r"^\d+\. ", line):
            flush_paragraph(); story.append(Paragraph(clean(re.sub(r"^\d+\. ", "", line)), styles["BulletFinal"], bulletText="•")); continue
        if line.startswith("|"):
            flush_paragraph(); paragraph.append(line.replace("|", " · ").strip(" ·")); continue
        paragraph.append(line)
    flush_paragraph(); flush_code()
    doc.build(story)
    print(TARGET)


if __name__ == "__main__":
    build()
