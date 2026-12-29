# API Reference

The authoritative machine-readable specification is [`openapi.json`](./openapi.json), generated from the live FastAPI application on 2026-12-28. It contains **121 paths**. All routes except health/readiness and public authentication require a Bearer access token; research, Tutor, library, speech, and learner records are ownership-scoped.

## Route groups

| Group | Representative endpoints | Purpose |
|---|---|---|
| Authentication | `POST /auth/register`, `POST /auth/login` | Create account and issue access token |
| Profile | `GET/PATCH /users/me`, `/users/me/preferences` | Owned profile and preferences |
| Dashboard | `GET /dashboard/overview`, `/dashboard/summary` | Progress, next move, activity summaries |
| Practice | `/practice/activities`, `/practice/sessions` | Shared activity/session contracts |
| Speaking | `/speaking/catalog`, `/speaking/evaluate`, `/speaking/mock/complete`, `/speaking/history` | Speaking catalog, evaluation, history |
| Listening | `/modules/listening*` | Modules, synthetic playback, grade, history |
| Reading | `/reading/passages*`, `/reading/tests/*` | Academic/general passages, grade, read-aloud |
| Writing | `/writing/catalog`, `/writing/evaluate`, `/writing/analyze-draft`, `/writing/mock/evaluate` | AI coaching and saved writing workflow |
| Grammar | `/grammar/topics`, `/grammar/sessions*` | Deterministic grammar sessions |
| Vocabulary | `/vocabulary/catalog`, `/vocabulary/notebook`, `/vocabulary/quiz*` | Dictionary, notebook, review and quizzes |
| Phoneme Academy | `/phoneme-academy/curriculum`, `/lessons/*`, `/progress` | 44 lessons, progress, deterministic quizzes |
| Pronunciation | `/pronunciation/status`, `/catalogue`, `/analyze` | Evidence-aware pronunciation workflows |
| Library | `/library/books*`, `/library/collections*` | Shared/private PDFs and annotations |
| Speech | `/speech/status`, `/transcribe`, `/analyze`, `/synthesize`, `/alignment/*` | Optional speech processing |
| Study plan | `/adaptive/plan`, `/learning-support/report` | Plan and fixed-cutoff support |
| AI Tutor | `/tutor/conversations*`, `/tutor/summaries/*`, `/tutor/actions/confirm` | Grounded Tutor conversation and quizzes |
| ML research | `/ml/status`, `/ml/research*`, `/ml/predict` | Gated research status and compatible inference |
| System | `/health`, `/ready` | Service and dependency readiness |

## Request and response rules

The OpenAPI file contains the exact Pydantic request and response schemas, required fields, status codes, and validation errors. Common failures are `401` for missing/invalid authentication, `403` for disallowed ownership or consent, `404` for unavailable owned content, `409` for duplicate/conflicting state, `413/415/422` for upload or validation errors, and `429` for quota/rate limits.

Safe example:

```powershell
$body = @{ email = 'learner@example.test'; password = 'enter-locally' } | ConvertTo-Json
Invoke-RestMethod http://127.0.0.1:8001/auth/login -Method Post -ContentType 'application/json' -Body $body
```

Never place a real password, token, database URL, or provider key in documentation or source control.

## Research inference audit metadata

Successful `POST /ml/research/early-warning/infer`, `POST /ml/research/writing/infer`, and `POST /ml/research/pronunciation/infer` responses include `execution_id`, `artifact_sha256`, `inference_latency_ms`, `research_only`, and `production_activation`. These fields identify the verified artifact execution without storing raw essays, recordings or feature vectors. Pronunciation responses keep `evidence_status=NOT_ENOUGH_EVIDENCE` for feature-vector-only input.
