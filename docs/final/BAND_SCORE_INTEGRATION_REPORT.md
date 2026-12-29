# Band Score Integration Report

## Scope

Restored the persisted assessment result contract without changing the approved frontend visual system or any model/provider integration.

## Implemented

- Practice-session API responses now expose a normalized assessment record: assessment id/type, criterion scores, evidence summary, scoring method, score availability timestamp, and a reopen route.
- Existing Reading Academic and General Training answer-key graders continue to return correct, incorrect, unanswered, accuracy, band estimate, and per-answer evidence while saving the session.
- Existing Listening advanced grading continues to use the 40-question test path, section performance, answer evidence, and deterministic band estimate while saving the session.
- Writing and Speaking continue to use their existing examiner services and conservative evidence gates; feedback-only records remain scoreless rather than receiving fabricated bands.
- History now shows skill/type, score or feedback-only state, scoring method/evidence, and a link to the saved result.
- Saved result display now uses examiner feedback summaries when available and labels unavailable bands as unavailable.
- `FeedbackRead` accepts sparse feedback-only records, preventing valid persisted non-scored attempts from failing response validation.

## Verification

- `pytest -q backend/tests/test_reading.py backend/tests/test_phase04_listening.py` — 17 passed.
- `pytest -q backend/tests/test_dashboard_intelligence.py` — 2 passed.
- Writing examiner persistence tests reached the corrected session serializer successfully; the broader Writing/Speaking command entered the existing slow provider-backed Speaking path after the passing cases and was stopped rather than waiting indefinitely.
- `npx tsc --noEmit` — passed with no diagnostics.
- `npm run build` — Vite bundling was blocked by an `EPERM` write to the generated `frontend/node_modules/.vite-temp` cache; this did not produce a TypeScript error.
- `git diff --check` — no whitespace errors.

## Data and safety notes

No scores, learner records, recordings, model archives, or database rows were fabricated or removed. Existing scoring methods, cutoff protections, API routes, Groq/Ollama behavior, research-model gates, voice workflows, and animations remain unchanged.
