# Four-Skill Scoring and Workspace Repair Report

Date: 2026-12-30
Baseline: commit `0b73173` and the verified follow-up Tutor/navigation worktree

## Outcome

The remaining four-skill result, persistence, pronunciation-evidence, selector, and workspace defects were repaired without replacing the approved frontend or changing the visual system. The React shell, animations, API paths, PostgreSQL/SQLAlchemy persistence, Groq/Ollama routing, RAG context, and three trained ML model artifacts remain in place.

## Confirmed repairs

- Listening now assigns a band only to the complete 40-question assessment. Short or partial practice retains raw accuracy and feedback-only status. Nullable band rendering was fixed in both Listening result experiences.
- Reading result metadata now exposes raw score, accuracy, deterministic Academic/General Training conversion method, assessment status, and score-availability time. Read-aloud remains separate from official Reading scoring.
- Speaking and read-aloud feedback fields that were being dropped when a saved session was reopened are now retained in `FeedbackRead`, including transcript analysis, criterion details, read-aloud alignment, recording links, assessment metadata, and score-availability time.
- Speaking grammar evidence now carries the persisted recording link. Read-aloud alignment mistakes now carry genuine evidence, correction, uncertainty, and recording metadata for the Mistake Notebook.
- Read-aloud transcription is bounded to 45 seconds, word retry to 30 seconds, and the captured recording remains available for retry. Cloud-consent/configuration errors now offer a direct Profile Preferences action; consent is never bypassed.
- Individual Writing practice accepts a non-empty response below the 150/250 IELTS thresholds as feedback-only. It withholds the band and criterion scores until the applicable full-task threshold is reached. The full mock remains strict at 150/250.
- Writing submission attempt IDs make browser/network retries idempotent, preventing duplicate persisted attempts.
- Writing full-mock feedback now persists assessment type, scoring method, and score-availability time.
- Writing, Listening, Reading setup, Speaking topics, Read-Aloud passages, Grammar/Vocabulary activity tabs, and Mistake Notebook filters use the existing accessible collapsible option-panel component to reduce excess workspace height without redesigning the approved shell.
- Practice History requests up to 50 sessions instead of silently limiting the browser to five.
- Vite now uses the native config loader and a project-local cache directory, preventing the Windows `node_modules/.vite-temp` EPERM path while preserving dependency prebundling and React’s runtime module format.

## Live assessment verification

An isolated verification account was used against the running API and PostgreSQL database. No existing learner records were edited or deleted.

| Skill | Live submission | Immediate result | Persisted reopen |
| --- | --- | --- | --- |
| Speaking | Text-fallback examiner path | 4 supported criteria; `feedback_only`; overall band withheld because pronunciation correctness evidence was unavailable | Matched transcript, criteria, feedback status, and no fabricated band |
| Reading | Academic 40-question mock | Raw `8/40`, deterministic band `3.5` | Matched score and feedback |
| Listening | Complete 40-question mock | Raw `8/40`, deterministic band `3.5`, `estimated` | Matched score and feedback |
| Writing | Full Task 1 + Task 2 mock | 504 and 836 words; combined coaching band `5.5` | Matched score and feedback |

The four sessions appeared together in the authenticated History response. The corresponding dashboard lifecycle was exercised by the browser regression suite; a separate login-after-assessment check restored a persisted Listening score and Dashboard card (`assessment_count=1`, latest score `0.0`) without manual refresh.

The short Writing safeguard was also exercised live: a below-threshold response persisted as `feedback_only` with zero scored criteria, and the same attempt ID returned the original session rather than creating a second History row.

## Verification matrix

- Backend health: `/health` returned `status=ok`.
- Backend readiness: `/ready` returned `status=ready`, `database=postgresql`.
- Full backend suite: **195 passed, 3 skipped, 19 warnings**.
- TypeScript and Vite production build: **passed**, 89 modules transformed.
- Full Playwright suite: **10 passed** in 1.6 minutes with the local backend and Vite server.
- Actual Assessment Result, Dashboard, and History screenshots were captured by the browser suite:
  - `docs/final/manual-testing/evidence/navigation-upgrade-assessment-result.png`
  - `docs/final/manual-testing/evidence/navigation-upgrade-dashboard.png`
  - `docs/final/manual-testing/evidence/navigation-upgrade-history.png`
- Read-aloud alignment evidence, nullable Speaking results, Speaking Dashboard lifecycle, and Speaking History lifecycle screenshots were refreshed by their passing regression tests.
- Vite’s first browser attempt exposed the environment’s Node `spawn EPERM`; the elevated rerun passed after restoring dependency optimization. The application itself was not altered to disable React dependency prebundling.

## Honest limitations and blockers

- Groq was not live-available in this environment during verification (`groq_api_available=false` / model unavailable). The existing Groq integration remains configured; live provider-backed requests used the available Ollama fallback where required.
- The physical microphone and real Whisper audio path were not tested with a human recording in headless automation. The report therefore does not claim physical microphone success. Browser MediaRecorder lifecycle tests used controlled test doubles only.
- The pronunciation pipeline continues to return `NOT_ENOUGH_EVIDENCE` when phoneme-level correctness is not validated. No weakest phoneme, pronunciation band, or acoustic claim was invented.
- The exact owner-approved numeric “short practice minimum” was intentionally not guessed. The implementation accepts non-empty individual practice text and clearly withholds full-task scoring below the existing IELTS 150/250 thresholds; the product owner should confirm whether a larger configurable practice minimum is desired.
- Existing ML compatibility warnings remain from the installed scikit-learn version used to load the preserved trained artifacts. The model tests passed, and no model archive was changed or re-serialized.
