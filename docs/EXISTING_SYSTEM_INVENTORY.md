# Existing system inventory

Source inspected read-only: `D:\IELTS PROJECT`.

## Backend

The active FastAPI entry point is `backend/app/main.py`. It registers health, authentication, users, dashboard, practice, speaking, reading, listening/modules, writing, pronunciation/speech, adaptive plans, diagnostic, knowledge/RAG, AI/tutor, vocabulary, grammar, tracking, mistakes, ML/research, and digital-library routers. SQLAlchemy models cover users, practice sessions, preferences, diagnostics, learning events, tutor, vocabulary, grammar, and library data. Alembic contains migrations `0001` through `0010`.

Authentication uses JWT/PyJWT and pwdlib/Argon2. Database access uses PostgreSQL through SQLAlchemy and psycopg. Startup refuses a missing database URL and only creates the explicitly listed baseline tables; V2 has not run startup migrations.

AI and speech integration points include Groq, Ollama, ChromaDB RAG, Faster-Whisper, FFmpeg/FFprobe helpers, MFA alignment jobs, Wav2Vec2 feature contracts, pronunciation uncertainty, writing estimation, adaptive planning, and research-only ML gates. Heavy models are not loaded by ordinary startup.

## Frontend

`frontend/src/App.tsx` is the authoritative active route inventory. It lazy-loads the dashboard, practice/session/results, grammar, speech, speaking, listening, pronunciation, plan, diagnostic, profile, writing, reading, tutor, mock exam, history, vocabulary, library/reader, mistakes, and research analytics pages. Unreferenced files under `src/pages` were not treated as active functionality.

## Deliberate exclusions

No old Git history, `.env`, database (`ielts_coach.db`), node_modules, Vite dist output, virtual environment, recordings, raw datasets, model caches, or duplicate frontend handover/staging variants were copied.
