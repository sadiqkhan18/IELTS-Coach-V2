# Technology Stack

| Layer | Actual technology |
|---|---|
| Frontend | React 19, TypeScript 7, Vite 8, Tailwind CSS 4, existing CSS animations, React Router |
| API | Python, FastAPI, Pydantic, Uvicorn |
| Persistence | PostgreSQL 17, SQLAlchemy, Alembic, psycopg |
| Authentication | JWT Bearer tokens, Argon2 password hashing, ownership-scoped queries |
| PDF | Installed PDF.js through `pdfjs-dist` |
| AI | Local Ollama `qwen3:4b`; optional Groq OpenAI-compatible integration |
| Speech | Browser recording/TTS plus configured transcription, audio analysis and optional alignment services |
| ML research | scikit-learn Random Forest, frozen Wav2Vec2 acoustic embeddings, TF-IDF and Ridge regression |
| Testing | Pytest, TypeScript compiler, Vite build, Playwright 1.66.1 |
| Operations | PowerShell startup scripts, Git-ignored `backend/.env`, health/readiness endpoints |

Optional speech model files and Groq credentials are environment-specific. They are not downloaded, embedded, or included in the release package by Phase 08.
