# IELTS-Coach V2

IELTS-Coach is an AI-assisted IELTS preparation system for Sadiq Ullah (Roll 034). It combines four-skill practice, authenticated learner progress, bounded AI tutoring, a Digital Library/PDF reader, pronunciation evidence workflows, and three research-only machine-learning demonstrations.

The approved 3D-inspired visual direction is preserved in the React/Vite frontend. The FastAPI backend, PostgreSQL/SQLAlchemy models, native Fetch API client, Tailwind styling, and installed PDF.js reader remain the source of truth for the working application.

## Quick mode

Quick mode starts the real application without downloading or retraining research models. The deterministic Dashboard, Reading, Listening, Writing, Speaking, History, Grammar/Vocabulary, Digital Library, PDF reader, and protected API routes work with the base stack. AI Tutor requests need either local Ollama or an enabled Groq key; speech-to-text, TTS, MFA alignment, and live Wav2Vec2 extraction are optional environment features.

From Windows PowerShell:

```powershell
Set-Location D:\IELTS-COACH-V2
python -m pip install -r backend\requirements.txt
Copy-Item backend\.env.example backend\.env
# Edit backend\.env: set a local PostgreSQL DATABASE_URL and a private SECRET_KEY.
python -m alembic -c alembic.ini upgrade head
& .\scripts\start_backend.ps1
& .\scripts\start_frontend.ps1
```

Open `http://127.0.0.1:5174`. Check the API with `Invoke-RestMethod http://127.0.0.1:8001/health` and PostgreSQL readiness with `Invoke-RestMethod http://127.0.0.1:8001/ready`. The backend intentionally refuses to start without `DATABASE_URL`; no learner database or secret is included in this repository.

For the three reviewed artifact demonstrations without retraining:

```powershell
python src\verify_models.py
```

The command uses the manifest-verified artifacts under `models/`. Backend runtime inference uses the existing `storage/models/phase06_runtime` location when it is provisioned locally. All three endpoints remain `research_only` and `production_activation=false`.

## Features and architecture

- React 19 + TypeScript + Vite + Tailwind UI with the approved 3D design language and responsive routes.
- FastAPI routers and Pydantic schemas for authentication, dashboard intelligence, four IELTS skills, AI Tutor, Library/RAG, pronunciation, learning activity, and research inference.
- PostgreSQL with SQLAlchemy and Alembic migrations; learner-owned records are scoped to the authenticated user.
- Local Ollama (`qwen3:4b`) and optional Groq integration with consent, quota, timeout, and fallback controls.
- PDF.js rendering and authenticated Digital Library ingestion with rights confirmation and private storage boundaries.
- Three research artifacts: OULAD early-warning Random Forest, IELTS Writing Task 2 TF-IDF + Ridge, and SpeechOcean762 Wav2Vec2-feature pronunciation Random Forest.

See [`docs/final/04_SYSTEM_ARCHITECTURE.md`](docs/final/04_SYSTEM_ARCHITECTURE.md), [`docs/final/06_API_REFERENCE.md`](docs/final/06_API_REFERENCE.md), and [`docs/BACKEND_REUSE_MAP.md`](docs/BACKEND_REUSE_MAP.md) for implementation details.

## Technology and dependencies

Backend dependencies are in [`backend/requirements.txt`](backend/requirements.txt). Optional speech and ML dependencies are in [`backend/requirements-speech.txt`](backend/requirements-speech.txt) and [`backend/requirements-ml.txt`](backend/requirements-ml.txt); the root [`requirements.txt`](requirements.txt) combines the complete Python dependency set. Node dependencies are pinned in [`frontend/package-lock.json`](frontend/package-lock.json).

```powershell
Set-Location D:\IELTS-COACH-V2\frontend
npm ci
npm run build
```

The optional Wav2Vec2 worker uses PyTorch, Transformers, SoundFile, and SciPy. Install a Windows-compatible PyTorch wheel from the official PyTorch selector, then install the optional packages listed in the root requirements file. Do not download model weights into Git.

## PostgreSQL, AI, MFA, and speech configuration

Copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL`, `SECRET_KEY`, and `FRONTEND_URL`. Use a separate local database named `ielts_coach_v2`; do not reuse a legacy project database.

- Ollama: run Ollama locally and pull the configured `qwen3:4b` model. The app reports a provider-unavailable state if Ollama is stopped.
- Groq: set `GROQ_ENABLED=true` and `GROQ_API_KEY` only in the ignored local `.env`. Never place the key in source, screenshots, logs, or Git history.
- Whisper/Piper: configure `WHISPER_MODEL_PATH` and `piper_model_path` only when local speech resources and microphone playback are available.
- MFA: configure the executable, dictionary, and acoustic model paths. MFA boundaries are evidence for alignment; they are not themselves pronunciation correctness scores.
- Wav2Vec2: the reviewed contract is `facebook/wav2vec2-base-960h`, 16 kHz, frozen layer 6, 768-dimensional mean pooling within MFA phone boundaries. The current live browser flow does not create verified Wav2Vec2 vectors, so the product keeps personal pronunciation scoring gated.

The current acceptance status is conditional: physical microphone, live STT, audible playback, MFA resources, and compatible Wav2Vec2 extraction need owner/environment confirmation. Research outputs are never presented as official IELTS bands.

## Datasets and training

Raw datasets are intentionally not committed. Exact local audit values, source URLs, licenses as recorded by the project, dimensions, preprocessing, leakage controls, and limitations are in [`data_dictionary.md`](data_dictionary.md). The current audit records:

- OULAD from UCI dataset 349, CC BY 4.0; the selected artifact uses 13 activity features before a strict day-30 cutoff and predicts an OULAD course outcome, not IELTS risk.
- `chillies/ielts-writing-task2-essays` from Hugging Face, 8,049 original rows and 8,013 eligible rows after the recorded zero-label filter; publisher label provenance is not independently verified.
- SpeechOcean762 from OpenSLR SLR101, CC BY 4.0; 5,000 official utterances, 94,445 phoneme annotations, and 70,454 final feature observations in the supplied training artifact.

The commands below reproduce the supplied training pipelines only when the authorized raw/cache inputs are available. They are not required for application startup:

```powershell
python scripts\train_early_warning_day30.py --candidate <authorized-oulad-day30-candidate.parquet> --output storage\models\early_warning_research_v1
python scripts\train_writing_score_research.py --source <path-to-train-00000-of-00001.parquet> --output storage\models\writing_research_v1
python scripts\train_speechocean762_phoneme_assessment.py --output storage\models\phoneme_assessment_research_v1
```

The SpeechOcean762 command expects the audited `phoneme_candidate.csv`, `acoustic_features.npy`, and cached Wav2Vec2 feature matrix in its output directory. Recreate those inputs only from authorized data and document their hashes. Do not activate or redistribute raw research archives.

## Testing

```powershell
Set-Location D:\IELTS-COACH-V2
python -m pytest backend/tests
Set-Location frontend
npm run build
npm run test:e2e
```

The checked-in acceptance reports record the latest verified outcomes and environment-dependent skips under [`docs/final/`](docs/final/). Use a disposable PostgreSQL test database; never point tests at learner data.

## Free Render + Neon deployment

The repository now includes [`render.yaml`](render.yaml) for two Render Free services on `master`: `ielts-coach-api` (FastAPI) and `ielts-coach-web` (the unchanged Vite/React build). The Blueprint uses `autoDeployTrigger: checksPass`, a one-worker API process, `/health` checks, and an SPA rewrite to `index.html`. It does not define Render Postgres, paid compute, a disk, or a worker.

Create a Neon Free project and enter its pooled connection as `DATABASE_URL` and its direct connection as `MIGRATION_DATABASE_URL` in Render's private environment variables. Set a long random `SECRET_KEY`, the Groq key, and the final `FRONTEND_URL`. Never commit these values. The web service receives `VITE_API_BASE_URL` at build time and never sees the Groq key.

Deployment guides and the truthful current state are in [`docs/deployment/`](docs/deployment/). The current application still uses local filesystem adapters for PDF/recording storage and a local Chroma index. Render Free has no persistent disk, so those features are marked ephemeral until a Neon Object Storage adapter is configured and live-tested; the deployment does not claim persistence that has not been verified.

## Repository organization

```text
src/                         submission-friendly model verification entrypoint
backend/                     FastAPI, SQLAlchemy, Alembic, tests, AI and ML services
frontend/                    React/TypeScript/Vite/Tailwind application and Playwright tests
scripts/                     training, verification, startup, and evidence tooling
models/                      reviewed, manifest-paired research artifacts
notebooks/                   reconstructed reproducible research notebooks
docs/                        phase reports, API/architecture docs, and submission package
data_dictionary.md           verified dataset audit summary
experiment_log.csv          verified model metrics and comparisons
```

The private target repository is `https://github.com/sadiqkhan18/IELTS-Coach-V2`. The final package checklist is [`docs/submission/FINAL_SUBMISSION_CHECKLIST.md`](docs/submission/FINAL_SUBMISSION_CHECKLIST.md). Missing manual artifacts are listed there by their exact required filename and destination.
