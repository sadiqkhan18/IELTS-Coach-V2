"""Build the six-page screenshot evidence report from checked-in evidence."""
from pathlib import Path
from PIL import Image
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / "docs" / "evidence"
SHOT_DIR = EVIDENCE / "screenshots"
PDF = EVIDENCE / "Evidence_Roll034.pdf"

items = [
    ("01-dashboard.png", "01 · Environment, architecture and learner dashboard",
     "Verified UI capture from the React/Vite app. The project uses React + TypeScript + Vite + Tailwind, native Fetch, FastAPI, PostgreSQL/SQLAlchemy and PDF.js. The dashboard exposes the four IELTS skills and study navigation."),
    ("02-writing-research.png", "02 · Writing model and safe research status",
     "Writing workspace capture. The visible research card states TF-IDF + Ridge, 8,013 eligible examples and NOT_VALIDATED; it does not present an official IELTS score. The checked-in holdout values are MAE 1.102988, RMSE 1.326134 and R² 0.209713."),
    ("03-pronunciation-lab.png", "03 · Pronunciation feature pathway and MFA status",
     "Pronunciation Lab capture. It explicitly reports proxy-only alignment because MFA is unavailable in this environment and withholds personal weakest-phoneme claims. The artifact documents frozen Wav2Vec2 layer-6, 768-dimensional features; holdout MAE 0.1886 and R² about 0.0796."),
    ("04-early-warning.png", "04 · Early-warning support and Random Forest evidence",
     "Study Plan capture. The product separates transparent activity support from the OULAD research classifier. Verified holdout metrics: accuracy 0.614515 (61.45%), precision 0.524663, recall 0.570285 and F1 0.546524. The classifier is research-only because OULAD is not an IELTS learner dataset."),
    ("05-digital-library.png", "05 · PDF ingestion, Digital Library and book-based RAG surface",
     "Digital Library capture. It shows catalogue browsing and rights-cleared PDF upload fields. The backend supports authenticated PDF ingestion and reader actions; private uploads and learner records are excluded from this report. RAG status is documented in the project reports rather than claimed from this screenshot alone."),
    ("06-ai-tutor.png", "06 · AI Tutor, integrations, testing and limitations",
     "AI Tutor capture. The checked-in integration uses Ollama qwen3:4b with bounded generation; Groq is optional and key-dependent. Whisper, physical microphone, audible playback and MFA remain environment-dependent. Final reports record 192 backend tests passed, 3 skipped, TypeScript/Vite build passed and Playwright 9/9 passed."),
]

def fit_image(path: Path, max_w: float, max_h: float):
    with Image.open(path) as im:
        w, h = im.size
    scale = min(max_w / w, max_h / h)
    return w * scale, h * scale

def unit(v):
    return v * 72 / 25.4

def footer(c, page):
    c.setStrokeColor(colors.HexColor("#d7e2dd"))
    c.line(unit(18), unit(14), unit(279), unit(14))
    c.setFont("Helvetica", 8)
    c.setFillColor(colors.HexColor("#53645e"))
    c.drawString(unit(18), unit(9), "IELTS-Coach · AI Lab Final Term Project · Sadiq Ullah · Roll 034")
    c.drawRightString(unit(279), unit(9), f"Page {page} of 6")

def build():
    EVIDENCE.mkdir(parents=True, exist_ok=True)
    c = canvas.Canvas(str(PDF), pagesize=landscape(A4))
    page_w, page_h = landscape(A4)
    for page, (filename, title, caption) in enumerate(items, 1):
        c.setFillColor(colors.HexColor("#f7f4ea")); c.rect(0, 0, page_w, page_h, fill=1, stroke=0)
        c.setFillColor(colors.HexColor("#124b3d")); c.setFont("Helvetica-Bold", 9)
        c.drawString(unit(18), page_h-unit(14), "AI LAB EVIDENCE REPORT")
        c.setFont("Helvetica-Bold", 18); c.setFillColor(colors.HexColor("#173f3a"))
        c.drawString(unit(18), page_h-unit(25), title)
        c.setFillColor(colors.HexColor("#65756f")); c.setFont("Helvetica", 8)
        c.drawRightString(unit(279), page_h-unit(14), "Verified project evidence")
        path = SHOT_DIR / filename
        iw, ih = fit_image(path, unit(258), unit(130))
        x, y = (page_w-iw)/2, page_h-unit(34)-ih
        c.setFillColor(colors.white); c.roundRect(x-5, y-5, iw+10, ih+10, 5, fill=1, stroke=0)
        c.drawImage(ImageReader(str(path)), x, y, width=iw, height=ih, preserveAspectRatio=True, anchor='c')
        text_y = y - unit(10)
        c.setFillColor(colors.HexColor("#263b35")); c.setFont("Helvetica", 10)
        words = caption.split(); line = ""; lines = []
        for word in words:
            test = (line + " " + word).strip()
            if c.stringWidth(test, "Helvetica", 10) > unit(255): lines.append(line); line = word
            else: line = test
        if line: lines.append(line)
        for i, line in enumerate(lines[:5]): c.drawString(unit(21), text_y-i*unit(5), line)
        footer(c, page); c.showPage()
    c.save()
    print(PDF)

if __name__ == "__main__":
    build()
