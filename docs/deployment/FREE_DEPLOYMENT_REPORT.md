# IELTS-Coach V2 free deployment report

Audit date: 2026-12-30
Repository: `sadiqkhan18/IELTS-Coach-V2`
Branch: `master`

## Result

The repository is prepared for a Render Free + Neon Free deployment, but no live cloud service was created from this workspace. Render account authorization, Neon project creation, database connection strings, Groq secret entry, and final live URLs require the owner to complete the provider dashboards. No paid resource was created or requested.

## Audited application

- Frontend: React 19, TypeScript 7, Vite 8, Tailwind 4, native Fetch, BrowserRouter, and the existing approved visual design.
- Backend: FastAPI, Uvicorn, Pydantic Settings, SQLAlchemy, Alembic, PostgreSQL/psycopg, authenticated learner routes, Groq HTTP integration, optional Ollama, Chroma-backed RAG, PDF.js-compatible reader APIs, and speech/MFA services.
- Database: existing Alembic migrations through the current repository head. Production now supports a pooled `DATABASE_URL` plus optional direct `MIGRATION_DATABASE_URL`.
- ML: the reviewed Random Forest, TF-IDF/Ridge, and pronunciation artifacts are in `models/`; the Render Blueprint sets `PHASE06_MODEL_ROOT=models` and does not load them during startup.
- CI/CD: `.github/workflows/ci.yml` runs backend tests, frontend build, Playwright, model smoke verification, Python compilation, and release safety checks. Render is configured to deploy only after CI checks pass.

## Implemented deployment changes

1. Added `render.yaml` with one Free web service and one Free static site, both on `master`.
2. Added a production inference dependency file without installing optional Whisper, Piper, MFA, Torch, or training/plot packages.
3. Added Render `PORT` startup, `/health` check, one worker, exact production CORS origin, and Vite production API URL configuration.
4. Added a direct migration URL and bounded PostgreSQL pool settings for Neon.
5. Added CI and a release safety scan that rejects common credential patterns, forbidden private/runtime paths, and files over GitHub's 100 MB single-file limit.
6. Added deployment, Neon, CI/CD, testing, limitation, and rollback guides.

## Remaining blockers

- Render and Neon accounts are not authenticated in this workspace, so live URLs, service IDs, Neon connection strings, and deployment results cannot be verified.
- Neon Object Storage credentials are not available. The current PDF and recording adapters remain local filesystem adapters; Render Free storage is ephemeral. The deployed profile uses `/tmp` paths to make this limitation explicit.
- The Chroma RAG index remains local-disk based. It cannot be claimed persistent across Render restarts until a persistent object-store snapshot or a verified database-backed index is implemented.
- Ollama/Qwen3 is intentionally disabled on Render; it remains supported locally. Groq is the only configured cloud AI provider for the production Blueprint.
- MFA and live Wav2Vec2 extraction remain unavailable unless compatible Linux CPU resources and model assets are supplied. The existing `NOT_ENOUGH_EVIDENCE` safeguards remain.

No live PASS, provider latency, database persistence, storage persistence, or automatic-deployment claim is made until the owner completes the provider steps and runs the production test matrix.
