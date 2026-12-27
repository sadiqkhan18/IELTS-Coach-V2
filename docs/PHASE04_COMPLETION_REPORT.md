# Phase 04 Completion Report

## Scope

Phase 04 was verified against the approved frontend baseline `9801048`.
That commit was preserved unchanged; no frontend alignment, redesign, dashboard styling, or Phase 05 work was performed.

The existing Phase 04 workflows were audited and regression-tested:

- Speaking recording/transcript fallback, deterministic examiner feedback, saved recordings, history, and speech-analysis uncertainty labels.
- Listening reviewed four-section mocks, one-time synthetic playback, answer-key scoring, band estimates, transcript evidence, mistakes, and history.
- Reading academic/general-training tests, passage navigation, answer persistence, evidence review, repeated-word/read-aloud feedback, and duplicate-catalog protections.
- Writing draft analysis, task-aware minimums, examiner evaluation, criterion feedback, saved sessions, and mistake evidence.
- Practice-session and learning-activity persistence used by History and Dashboard views.

## Functional correction

`frontend/src/App.tsx` contained two `/vocabulary` routes. The earlier redirect always matched first, making the existing Vocabulary Builder unreachable. The duplicate route was removed and `/vocabulary` now resolves to the existing builder component. This is a routing correction only and does not change the approved visual baseline.

## Verification

- Targeted backend Phase 04 workflows: **39 passed**.
- Full backend regression suite: **163 passed, 3 skipped, 1 pre-existing environment failure**.
- The failure is `test_saved_calibration_artifacts_have_no_calibration_holdout_overlap`, which expects the absent research artifact `storage/models/phoneme_calibration_research_v1/holdout_interval_predictions.csv`. No research model or artifact was activated or fabricated.
- Frontend TypeScript check and Vite production build: **passed**.
- Live backend: `/health` returned `ok`; `/ready` returned `ready` with PostgreSQL ready.
- Live frontend smoke test at `/`, `/login`, and `/register`: all loaded at `http://127.0.0.1:5174` with no console or page errors.
- Existing protected workflow tests cover Speaking, Listening, Reading, Writing, History/Dashboard persistence, and assessment uncertainty behavior.

## Protected behavior

No database was created or reset. Learner records, API schemas, authentication, storage paths, PDF reader behavior, sidebar behavior, approved dashboard visuals, and existing AI/model safety gates were left intact.

Phase 05 was not started.
