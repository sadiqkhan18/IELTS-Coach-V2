# Backend reuse map

| V2 area | Reused source | Decision |
|---|---|---|
| API entry and CORS | `backend/app/main.py`, `config.py` | Reused; V2 ports supplied by environment/command |
| Routers and contracts | `app/routers`, `app/schemas` | Reused without endpoint redesign |
| Persistence | `app/database`, `app/models`, `alembic` | Reused; separate database URL only |
| AI | `app/ai` | Reused provider/RAG interfaces; secrets remain external |
| Learning | adaptive, diagnostic, practice, reading, writing, grammar, vocabulary, tracking, mistakes, tutor routers/services | Reused |
| Speech | `app/speech`, speech/pronunciation routers and services | Reused; no heavy model activation |
| Library | library router/model/schema and PDF service/frontend integration | Reused |
| Research ML | `app/ml`, ML/research routers and tests | Reused as research interfaces; activation remains gated |
| Regression coverage | `backend/tests` | Reused relevant tests |

The transfer was source-selective and omitted generated files and runtime data.
