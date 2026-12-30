"""Build a 17-page final report from existing checked-in screenshots only."""
from pathlib import Path
from PIL import Image
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas
import shutil

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "evidence"
SHOT = OUT / "final-report-screenshots"
PDF = OUT / "Evidence_Roll034_Final_Report.pdf"

def unit(v): return v * 72 / 25.4

SOURCES = {
    "01-cover-dashboard.png": "docs/final/screenshots/03-dashboard-light.png",
    "02-login.png": "docs/final/screenshots/01-login.png",
    "03-registration.png": "docs/final/screenshots/02-registration.png",
    "04-dashboard-dark.png": "docs/final/screenshots/04-dashboard-dark.png",
    "05-speaking.png": "docs/final/screenshots/05-speaking.png",
    "06-listening.png": "docs/final/screenshots/06-listening.png",
    "07-reading.png": "docs/final/screenshots/07-reading.png",
    "08-writing.png": "docs/final/screenshots/08-writing.png",
    "09-phoneme-academy.png": "docs/final/screenshots/10-phoneme-academy.png",
    "10-pronunciation.png": "docs/final/screenshots/11-pronunciation-lab.png",
    "11-early-warning.png": "docs/final/ml-website-verification/study-plan-early-warning-ml.png",
    "12-writing-ml.png": "docs/final/ml-website-verification/writing-task2-ml.png",
    "13-pronunciation-ml.png": "docs/final/ml-website-verification/pronunciation-ml-feature-vector-only.png",
    "14-history.png": "docs/final/screenshots/13-assessment-history.png",
    "15-library.png": "docs/final/screenshots/15-digital-library.png",
    "16-tutor.png": "docs/final/screenshots/16-ai-tutor.png",
    "17-reader.png": "docs/final/screenshots/19-library-reader.png",
}

PAGES = [
    ("01-cover-dashboard.png", "01 · Project overview and dashboard", "IELTS-Coach is an AI-assisted IELTS preparation system. This verified dashboard capture shows the approved React experience, skill navigation and learner activity surface. Student: Sadiq Ullah · Roll 034."),
    ("02-login.png", "02 · Environment setup and authentication", "Verified login capture from the React/Vite frontend. The documented stack includes React, TypeScript, Vite, Tailwind, native Fetch, FastAPI, PostgreSQL 17, SQLAlchemy, Alembic, Pytest and Playwright. Local credentials are excluded."),
    ("03-registration.png", "03 · Registration and protected application flow", "Verified registration screen. Authentication and learner-owned data paths are part of the backend contract; no student records, password hashes or tokens are included in this report."),
    ("04-dashboard-dark.png", "04 · Frontend repository working result", "Verified dark-theme dashboard capture from the final frontend evidence set. The project preserves the approved 3D-inspired visual direction and the React route tree instead of replacing it with a generic dashboard."),
    ("05-speaking.png", "05 · Speaking module and recording workflow", "Verified Speaking module capture. The project supports speaking practice, feedback and retry states. Physical microphone, local speech resources and audible playback remain environment-dependent and are not presented as universally validated."),
    ("06-listening.png", "06 · Listening module and speech-to-text status", "Verified Listening module capture. Listening practice and result flows are implemented. Whisper speech-to-text depends on local model/resource configuration; the runtime reports distinguish available UI from unvalidated physical speech execution."),
    ("07-reading.png", "07 · Reading module and PDF learning surface", "Verified Reading module capture. Reading practice, navigation and evidence-linked learning routes are included in the frontend. Digital Library and PDF reader integration are covered later in this report."),
    ("08-writing.png", "08 · Writing workspace, cleaning and preprocessing", "Verified Writing workspace. The checked-in audit records 8,049 original rows and 8,013 eligible rows after 36 zero-label exclusions, plus duplicate, prompt grouping, label and group-disjoint split checks before TF-IDF + Ridge fitting."),
    ("09-phoneme-academy.png", "09 · Phoneme practice and pronunciation learning", "Verified Phoneme Academy capture. The learner-facing catalogue provides general practice material. The product does not label a personal weakest phoneme unless calibration evidence supports it."),
    ("10-pronunciation.png", "10 · Pronunciation Lab and MFA runtime status", "Verified Pronunciation Lab capture. The interface visibly reports proxy-only alignment because MFA is unavailable in this environment. Alignment evidence is not converted into an unsupported pronunciation score."),
    ("11-early-warning.png", "11 · Early Warning Random Forest classifier", "Verified ML website capture. Holdout metrics: accuracy 0.614515 (61.45%), precision 0.524663, recall 0.570285 and F1 0.546524. The OULAD classifier remains research-only because OULAD is not IELTS learner data."),
    ("12-writing-ml.png", "12 · Writing TF-IDF and Ridge Regression", "Verified ML website capture. Holdout results: MAE 1.102988, RMSE 1.326134 and R² 0.209713. The prior 1.10 and 0.2097 values are rounded displays. It is not an official examiner-certified IELTS scorer."),
    ("13-pronunciation-ml.png", "13 · Wav2Vec2 feature extraction and Random Forest", "Verified ML website capture. The artifact uses frozen Wav2Vec2 layer-6, 768-dimensional mean-frame features with Random Forest regression. Holdout MAE is 0.1886 and R² is about 0.0796; personal score claims remain gated."),
    ("14-history.png", "14 · Assessment history and performance tracking", "Verified history capture. The project records assessment history and separates activity events from skill scores. Study-plan support is transparent and the research classifiers do not silently write learner predictions."),
    ("15-library.png", "15 · Digital Library and PDF ingestion", "Verified Digital Library capture. The UI supports catalogue browsing and rights-cleared PDF upload. Backend documentation covers authenticated ingestion and book knowledge/RAG integration; private PDFs and learner records are omitted."),
    ("16-tutor.png", "16 · AI Tutor, Groq and Ollama/Qwen integration", "Verified AI Tutor capture. Local Ollama qwen3:4b is bounded with thinking disabled and a token cap; Groq is optional and key-dependent. Personalization and evidence visibility remain explicit. No API key is included."),
    ("17-reader.png", "17 · PDF reader, testing evidence and final limitations", "Verified library-reader capture. Final records document backend regression 192 passed, 3 skipped, 19 warnings; TypeScript/Vite build passed; Playwright regression 9/9 passed in the acceptance run. Whisper, MFA and Groq remain environment-dependent."),
]

def footer(c, n):
    c.setStrokeColor(colors.HexColor("#d7e2dd")); c.line(unit(18), unit(14), unit(279), unit(14))
    c.setFillColor(colors.HexColor("#53645e")); c.setFont("Helvetica", 8)
    c.drawString(unit(18), unit(9), "IELTS-Coach · Final Project Report · Sadiq Ullah · Roll 034")
    c.drawRightString(unit(279), unit(9), f"Page {n} of 17")

def build():
    SHOT.mkdir(parents=True, exist_ok=True)
    for name, rel in SOURCES.items(): shutil.copy2(ROOT / rel, SHOT / name)
    c = canvas.Canvas(str(PDF), pagesize=landscape(A4)); pw, ph = landscape(A4)
    for n, (file, title, caption) in enumerate(PAGES, 1):
        c.setFillColor(colors.HexColor("#f7f4ea")); c.rect(0, 0, pw, ph, fill=1, stroke=0)
        c.setFillColor(colors.HexColor("#124b3d")); c.setFont("Helvetica-Bold", 9); c.drawString(unit(18), ph-unit(14), "IELTS-COACH · FINAL PROJECT REPORT")
        c.setFillColor(colors.HexColor("#173f3a")); c.setFont("Helvetica-Bold", 17); c.drawString(unit(18), ph-unit(25), title)
        c.setFillColor(colors.HexColor("#65756f")); c.setFont("Helvetica", 8); c.drawRightString(unit(279), ph-unit(14), "Verified repository/UI evidence")
        path = SHOT / file
        with Image.open(path) as im: w, h = im.size
        maxw, maxh = unit(258), unit(130); scale = min(maxw/w, maxh/h); iw, ih = w*scale, h*scale
        x, y = (pw-iw)/2, ph-unit(34)-ih
        c.setFillColor(colors.white); c.roundRect(x-5, y-5, iw+10, ih+10, 5, fill=1, stroke=0)
        c.drawImage(ImageReader(str(path)), x, y, width=iw, height=ih, preserveAspectRatio=True)
        c.setFillColor(colors.HexColor("#263b35")); c.setFont("Helvetica", 9.5)
        words, lines, line = caption.split(), [], ""
        for word in words:
            test = (line + " " + word).strip()
            if c.stringWidth(test, "Helvetica", 9.5) > unit(255): lines.append(line); line = word
            else: line = test
        if line: lines.append(line)
        ty = y-unit(10)
        for i, ln in enumerate(lines[:6]): c.drawString(unit(21), ty-i*unit(5), ln)
        footer(c, n); c.showPage()
    c.save(); print(PDF)

if __name__ == "__main__": build()
