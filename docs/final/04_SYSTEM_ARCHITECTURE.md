# System Architecture

## Runtime

The browser serves the approved React interface from Vite on `127.0.0.1:5174`. Native Fetch calls the FastAPI application on `127.0.0.1:8001`. FastAPI validates Pydantic request/response schemas, authenticates Bearer tokens, scopes all learner queries by the current user, and persists owned records in PostgreSQL 17 through SQLAlchemy. Alembic revision `0010_grammar_activity` is the current head.

The backend keeps normal application startup lightweight. Phase 06 model artifacts are lazy-loaded by authenticated research routes. The Tutor uses Ollama `qwen3:4b` in the current local configuration with thinking disabled and a 512-token cap. Groq integration is optional and disabled without a local key.

## Module workflows

Speaking, Listening, Reading, and Writing use deterministic catalogues and scoring where appropriate, with bounded AI coaching only where the route explicitly supports it. Grammar, Vocabulary, Phoneme Academy, Library, History, Study Plan, and Tutor are separate route modules sharing the authenticated shell. The Library reader keeps PDF.js page rendering, zoom, search, bookmarks, notes, highlights, and progress controls independent from the compact directory cards.

## Research boundary

The three model pipelines are separate from production assessment:

1. Early warning extracts strictly pre-cutoff OULAD activity features and returns research evidence.
2. Pronunciation uses compatible acoustic features and a speaker-grouped calibration gate. Current evidence returns `NOT_ENOUGH_EVIDENCE`.
3. Writing accepts supported Task 2 research input and returns a gated research estimate, never an official band.

## Diagrams

Editable Mermaid sources are in `diagrams/`: overall system, authentication, practice workflows, AI Tutor, ML pipelines, Library, and actual database relationships. The proposal’s separate speaking/listening/reading/writing flows are represented by the shared practice workflow plus each module’s implementation report and route contract.
