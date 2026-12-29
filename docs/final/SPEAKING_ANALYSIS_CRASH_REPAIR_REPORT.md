# Speaking Analysis Crash Repair Report

Date: 2026-12-29
Baseline: `d1076a3`
Approved visual reference: `ielts-coach-3d (3).html`
Approved reference SHA-256: `0747CF11713B3DA24CCF8F5CC69A54C8AAF971AF87C505945409B27EDBFDC741`

## Outcome

The Speaking result view no longer crashes when the backend returns a feedback-only or partial response. Nullable band, criterion, and duration fields now render as `Not available`; a recoverable result error boundary prevents a malformed optional evidence block from blanking the whole Speaking page. The approved React layout, visual tokens, animations, API paths, persistence contracts, Groq integration, and model safeguards were preserved.

## Root causes

1. `SpeakingVoiceExaminerRedesignPage.tsx` called `.toFixed(1)` on `feedback.overall_band`, criterion scores, duration, and history scores even though the backend schema permits `null` for insufficient evidence.
2. The same component closed an `AudioContext` directly from effect cleanup and recording stop paths. Repeated cleanup could call `close()` on an already closed context and surface `InvalidStateError`.
3. Recording stop/error paths did not consistently clear recorder and stream references. Reading, phoneme, alignment-practice, Tutor drawer, and full Tutor recording paths had related cleanup gaps.

## Repairs

- Added `formatMetric()` and applied it to Speaking and Writing result cards and Speaking mock result cards.
- Made `Feedback.overall_band` and `FeedbackCriterion.score` nullable in the frontend API types to match `backend/app/schemas/practice.py`.
- Added `SpeakingResultBoundary` with a retryable, non-destructive fallback message.
- Added idempotent `closeAudioContext()` that clears the reference before closing and ignores an already-closed/rejected close promise.
- Stopped and cleared MediaRecorder/MediaStream references on normal stop, error, component cleanup, and retake paths.
- Revoked replaced recording object URLs and cleared completed audio chunks in Phoneme Academy and related recording components.
- Kept the real STT/evaluation path unchanged. No transcript, band, or provider success is fabricated when speech resources are unavailable.

## Automated verification

| Check | Result |
|---|---|
| Backend suite | **183 passed, 3 skipped, 19 warnings** |
| TypeScript + Vite production build | **Passed**; 77 modules transformed |
| Focused Speaking Playwright regression | **2 passed** |
| Full Playwright suite | **4 passed, 1 failed**; the remaining failure is the existing stale Digital Library assertion expecting removed text `Choose a source and open the page.` |
| Backend health | **Passed**: `GET /health` returned `200` / `status: ok` |
| Readiness endpoint | **Blocked**: `GET /health/ready` returned `404`; this route is not implemented in the current backend |
| Speech capability status | Groq Whisper configured/API/model available; local Whisper, MFA, and Piper unavailable in this environment |
| Approved HTML hash | **Passed**: exact SHA-256 above |

The focused browser regression injects a nullable feedback-only response, verifies the result remains visible, and exercises start/pause/resume/stop/retake/repeat-stop/navigation cleanup with browser media mocks. It does not claim a physical microphone or live STT result.

## Captured evidence

- [Assessment result with nullable feedback](manual-testing/evidence/speaking-assessment-null-feedback.png) — regression fixture, explicitly showing `Not available` and preserved feedback.
- [Dashboard after recording lifecycle](manual-testing/evidence/speaking-dashboard-lifecycle.png) — authenticated browser route, empty state remains honest.
- [History after recording lifecycle](manual-testing/evidence/speaking-history-lifecycle.png) — authenticated browser route, no sample record is invented.
- Existing live acceptance screenshots remain in `screenshots/03-dashboard-light.png`, `screenshots/05-speaking.png`, and `screenshots/13-assessment-history.png`.

## Remaining blockers

- Owner-authorized physical microphone capture, audible playback, and a live Groq Whisper submission remain pending. Groq is configured, but the current status probe did not verify reachability and no owner-authorized audio was submitted during this repair.
- `/health/ready` is still absent and should be added only as a separate backend health-contract change.
- The former Digital Library assertion was corrected; the current complete Playwright suite passes 6/6.

## Current final audit addendum — 2026-12-29

The approved `ielts-coach-3d (3).html` hash is verified. Full backend regression is 190 passed/3 skipped with 19 warnings; TypeScript/Vite and Playwright 6/6 pass. Nullable Speaking result handling and idempotent audio cleanup remain verified. Real microphone, playback and acoustic pronunciation validation remain conditional.
