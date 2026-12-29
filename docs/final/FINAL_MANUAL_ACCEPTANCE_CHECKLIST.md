# Final Manual Acceptance Checklist

Date: 2026-12-29
Overall: **CONDITIONAL ACCEPTANCE**

| Area | Exact check | Observed result | Status | Evidence / next action |
| --- | --- | --- | --- | --- |
| Approved design | Hash `ielts-coach-3d (3).html` | Expected SHA-256 verified | PASS | Reference integrity check |
| Backend | `GET /health` | `status=ok` | PASS | Live backend |
| PostgreSQL | `GET /ready` | `status=ready`, `database=postgresql` | PASS | Live backend |
| Auth | Register/login/profile/ownership | All scripted checks passed | PASS | `manual-testing/evidence/auth-acceptance-summary.json` |
| ML controls | Run all three website controls | All executed, zero console/page errors | PASS | `ml-website-verification/` |
| Model hashes | Compare extracted files to manifests | 3/3 match | PASS | Final report artifact table |
| Early Warning | Compatible 13-feature inference | Actual class/probability returned | PASS | Research-only; no learner mapping |
| Writing ML | 250+ word Task 2 inference | Actual prediction returned | PASS | `NOT_VALIDATED`, separate from examiner |
| Pronunciation ML | 768-feature inference | Actual native-scale output returned | PASS | Feature-vector-only; `NOT_ENOUGH_EVIDENCE` |
| Read-Aloud | Reference/transcript evidence | Categories/highlighting/persistence present | PASS | Read-Aloud report and UI fixture |
| Speaking | Nullable/feedback-only path | No white screen; unsupported band withheld | PASS | Speaking lifecycle evidence |
| Reading | Authenticated assessment and reopen | Persisted score/feedback evidence present | PASS | `band-score-verification/reading-result.png` |
| Listening | Mock grading and reopen | Persisted score/feedback evidence present | PASS | `band-score-verification/listening-result.png` |
| Writing | Task workflow and reopen | Persisted coaching result evidence present | PASS | `band-score-verification/writing-result.png` |
| Dashboard | Auto-update and refresh/login | Latest supported values persisted | PASS | Dashboard and post-login screenshots |
| History | Every completed attempt | Saved records reopen without recalculation | PASS | `band-score-verification/history.png` |
| RAG | Counts and skill retrieval | 23 documents, 461 chunks, 185 exercises | PASS | Book-based RAG report |
| Tutor | Two conversation turns | Provider-unavailable response then Ollama fallback | PASS/CONDITIONAL | `manual-testing/evidence/tutor-acceptance-summary.json` |
| Backend tests | Full pytest | 190 passed, 3 skipped, 19 warnings | PASS | Skips below |
| TypeScript/Vite | `npm run build` | Passed | PASS | Build output |
| Playwright | Full suite | 6 passed | PASS | Elevated browser run |
| Responsive capture | Desktop/mobile routes | 21 screenshots, zero errors, no overflow | PASS | `screenshots/acceptance-summary.json` |
| Vite EPERM | Start frontend with `.vite-temp` | Started on 5174; issue not reproduced | PASS | Startup log |
| Real microphone/STT | Record and submit authorized audio | Not performed in headless run | BLOCKED | Owner must grant permission and submit real audio |
| MFA | Run real known-text alignment | Executable/assets unavailable | BLOCKED | Install approved MFA environment/assets |
| Wav2Vec2 | Extract training-compatible features | Runtime packages unavailable | BLOCKED | Install exact pinned stack after approval |
| Pronunciation labels | Independent human-labelled set | None supplied | BLOCKED | Provide permission-cleared evaluation set |

## Legitimate skipped backend tests

1. `test_mfa_integration.py`: requires `IELTS_MFA_TEST_AUDIO` and `IELTS_MFA_TEST_REFERENCE_TEXT` plus verified MFA resources.
2. `test_phase05_writing_score_estimation.py`: Phase 05 local artifacts are unavailable.
3. `test_real_speaking_pipeline.py`: authorized SpeechOcean762 audio and model fixture are unavailable.

Tests were not removed, disabled or weakened. No manual owner confirmation is recorded for the blocked physical checks.
