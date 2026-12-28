# Complete Functional Acceptance

| Module | Automated/live evidence | Manual boundary | Status |
|---|---|---|---|
| Authentication and ownership | Disposable registration, duplicate/invalid login, profile/preferences, protected route and cross-user denial all passed | Expiry timing was not waited out; invalid-token rejection passed | PASS |
| Dashboard and history | Live routes, API contracts, browser capture, existing E2E | A physical attempt must be completed to observe new activity visually | PASS |
| Speaking | Workspace route, backend speaking/speech tests, browser capture, failure-state code | Real mic, audible playback, live STT, voice follow-up | MANUAL_CONFIRMATION_REQUIRED |
| Listening | Catalogue, sections, deterministic grading tests, live workspace capture | Owner must confirm audible playback | MANUAL_CONFIRMATION_REQUIRED |
| Reading | Academic/general routes, scoring tests, live capture, existing E2E | Physical read-aloud requires owner hardware | PASS (digital workflow) |
| Writing | Task/catalogue/editor/examiner tests, live capture; Task 2 research inference | Provider response can be unavailable; no Task 2 model used for Task 1 | PASS |
| Grammar | Question/option/grading/history regression coverage and live capture | None identified in automated scope | PASS |
| Vocabulary | Dictionary/notebook/quiz/scheduler tests and live capture | None identified in automated scope | PASS |
| Phoneme Academy | 44 lessons/220 questions, deterministic quiz, progress and live route | Owner must confirm audible browser playback and recording | MANUAL_CONFIRMATION_REQUIRED |
| Pronunciation Lab | General practice list and uncertainty gate verified | No personal score/ranking is promoted | PASS (evidence safeguards) |
| Digital Library | 19 books; 57 first/middle/final PDF.js samples; reader capture | Private upload needs owner rights-cleared test file if desired | PASS |
| AI Tutor | First bounded turn real `ollama:qwen3:4b`; second turn truthful unavailable state | Provider must be available for two real generated turns | BLOCKED |
| Early warning | Strict cutoff, timezone, score timestamp and ownership tests passed | No production OULAD activation | PASS (rule-based support) |
| ML research | Three actual artifacts inferred | Research-only and calibration gates remain | PASS (research) |

## Acceptance decision

**CONDITIONAL ACCEPTANCE — REMAINING VERIFICATION REQUIRED.** No critical software defect was found in fresh automated checks, but the required owner-confirmed physical audio tests remain open and the second Tutor turn encountered a truthful provider-unavailable result.
