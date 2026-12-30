# IELTS-Coach AI Lab Evidence Index

Student: Sadiq Ullah  
Roll number: 034  
Report: `Evidence_Roll034.pdf`  
Scope: six-page submission requested by the student. The screenshots are copied from checked-in project evidence; no fabricated UI or metrics were added.

| Screenshot | Description | Verification status |
|---|---|---|
| `01-dashboard.png` | React dashboard, skill navigation and technology surface | Verified checked-in screenshot |
| `02-writing-research.png` | Writing workspace with TF-IDF/Ridge research safety label | Verified checked-in screenshot; model is not production activated |
| `03-pronunciation-lab.png` | Wav2Vec2/MFA pronunciation UI and evidence gate | Verified checked-in screenshot; MFA unavailable locally |
| `04-early-warning.png` | Study Plan, activity support and OULAD research control | Verified checked-in screenshot; OULAD model is research-only |
| `05-digital-library.png` | Digital Library and rights-cleared PDF ingestion surface | Verified checked-in screenshot; private data omitted |
| `06-ai-tutor.png` | AI Tutor interface and evidence rail | Verified checked-in screenshot; provider/speech availability is environment-dependent |

## Verified result reconciliation

- Early Warning: artifact accuracy `0.614515`, which rounds to `61.45%`; the previously reported value is consistent.
- Writing: artifact MAE `1.102988` rounds to `1.10`; R² `0.209713` rounds to `0.2097`; the previously reported values are consistent.
- Pronunciation: artifact MAE `0.1886`; R² is reported as `0.0796` in the evaluation report (approximately `0.07955` in the prior summary); this is a display-precision difference, not a new run.

## Important limitations

The three ML artifacts are research-only and are not official IELTS scorers. No raw datasets, private recordings, learner database rows, credentials, tokens or API keys are included. Groq is optional; Ollama status depends on the local provider; Whisper, physical microphone/audio playback and MFA require local resources that are not universally available. See `docs/final/08_DATASET_DOCUMENTATION.md`, `docs/final/09_ML_ALGORITHMS_AND_TRAINING.md`, `docs/final/10_MODEL_EVALUATION_AND_LIMITATIONS.md`, `docs/final/MFA_WAV2VEC2_RUNTIME_REPORT.md`, and `PROJECT_PROGRESS.md` for the detailed audit trail.
