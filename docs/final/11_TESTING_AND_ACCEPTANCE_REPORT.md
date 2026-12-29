# Testing and Acceptance Report

## Automated checks

| Check | Result | Notes |
|---|---|---|
| Backend Pytest | 174 passed, 3 skipped in the verified baseline | Skips are environment/resource guards; reasons are retained in the test output and prior phase reports |
| TypeScript | Passed | `npm run build` runs `tsc --noEmit` first |
| Vite production build | Passed | Existing source compiled successfully |
| Playwright baseline | 6 passed | Authenticated browser coverage includes registration/navigation/Tutor, Reading/Grammar, Vocabulary/Phoneme/Library/mobile, Read-Aloud evidence, and Speaking result lifecycle |
| Phase 08 browser capture | Passed | 21 sanitized screenshots; 0 console errors; 0 page errors; no measured overflow |
| Health/readiness | Passed | `ok` / `ready`; PostgreSQL connected |
| Groq provider | Passed | Authenticated `/models`; 11 models; `openai/gpt-oss-20b` and `whisper-large-v3-turbo` available |
| OpenAPI | Passed | 121 live paths captured to `docs/final/openapi.json` |
| Alembic | Passed | `0010_grammar_activity (head)` |
| Research inference | Passed | Three supplied models inferred with compatible inputs |

## Browser acceptance matrix

The shared catalogue audit found 23 actual project-owned PDFs. Byte-level PDF page counts matched the recorded catalogue values, and the PDF.js audit rendered page 1 of every shared book with no reader error.

| ID | Module | Actual result | Evidence | Status |
|---|---|---|---|---|
| A01 | Login/registration | Dedicated sanitized learner registered and dashboard opened | `01-login.png`, `02-registration.png`, `03-dashboard-light.png` | PASS |
| A02 | Dashboard themes | Light and dark routes rendered | `03-dashboard-light.png`, `04-dashboard-dark.png` | PASS |
| A03 | Speaking | Workspace loaded without console errors | `05-speaking.png` | PASS (route/UI) |
| A04 | Listening | Workspace and directory loaded | `06-listening.png` | PASS (route/UI) |
| A05 | Reading | Workspace loaded | `07-reading.png` | PASS (route/UI) |
| A06 | Writing | Workspace loaded | `08-writing.png` | PASS (route/UI) |
| A07 | Mock exam | Mock hub loaded | `09-mock-exam.png` | PASS (route/UI) |
| A08 | Phoneme Academy | Curriculum loaded; lesson and quiz result captured | `10-phoneme-academy.png`, `17-phoneme-lesson.png`, `18-phoneme-quiz-result.png` | PASS |
| A09 | Pronunciation/early warning | Lab and study-plan/report routes loaded | `11-pronunciation-lab.png`, `12-study-plan-early-warning.png` | PASS (route/UI) |
| A10 | History/grammar/vocabulary | Consolidated pages loaded | `13-assessment-history.png`, `14-grammar-vocabulary.png` | PASS (route/UI) |
| A11 | Library | 23 shared original-book directory rendered; compact cards | `15-digital-library.png`, `library-pdf-summary.json` | PASS |
| A12 | Reader | PDF.js rendered page 1 for all 23 shared PDFs; shared reader opened | `19-library-reader.png`, `library-pdf-summary.json` | PASS |
| A13 | Tutor | Full page and floating drawer opened | `16-ai-tutor.png`, `20-ai-tutor-drawer.png` | PASS (UI); real provider separately verified |
| A14 | Responsive | 390px dashboard rendered without overflow | `21-mobile-dashboard.png`, summary JSON | PASS |

## Manual/environment-dependent acceptance

Browser recording implementation, uploaded-audio processing contracts, and speech unavailable states are covered by code/tests. Physical microphone permission, actual live speech-to-text, and audible playback were not observed in this headless acceptance run and remain manual tasks. Groq text authentication, Tutor, Speaking, Writing, fallback, and latency checks are documented in `manual-testing/04_GROQ_PROVIDER_VERIFICATION.md`; no audio was uploaded because no authorized audio fixture was present.

## Final targeted Speaking/Listening/Tutor correction

The follow-up correction is recorded in `manual-testing/SPEAKING_LISTENING_TUTOR_IMPROVEMENT_REPORT.md`. Groq reuse and measured fallback behavior are recorded in `manual-testing/04_GROQ_PROVIDER_VERIFICATION.md`. TypeScript passed, the Vite production build passed with 76 transformed modules using isolated output, and the focused Tutor run reached 11 passing test dots before a Windows test-runner shutdown hang. Speaking now preserves failed recordings for retry, Listening handles synthetic speech start/error/end events and one-question navigation, and the Tutor exposes evidence-backed English-teacher correction fields. Physical audio, live STT, and audible playback remain `MANUAL_CONFIRMATION_REQUIRED`.

## Final pronunciation/ML acceptance rerun — 2026-12-29

- Full backend suite: **190 passed, 3 skipped, 19 warnings**.
- Skips: opt-in MFA/audio has no authorized audio/resources; Phase 05 writing local artifacts are unavailable; real SpeechOcean762 audio/model fixture is unavailable.
- TypeScript and Vite production build: **PASS**.
- Full Playwright suite: **6 passed** after the elevated Windows Chromium launch.
- Authenticated ML website controls: **PASS**, all three controls executed with zero console/page errors.
- Final browser capture: **21 screenshots**, zero console/page errors, no horizontal overflow.
- Backend `/health` and `/ready`: **PASS**, PostgreSQL ready.
- Physical microphone, live STT, physical playback, MFA and compatible Wav2Vec2 extraction: **BLOCKED/MANUAL_CONFIRMATION_REQUIRED**.

The detailed status matrix is `FINAL_MANUAL_ACCEPTANCE_CHECKLIST.md`; the overall status is Conditional Acceptance.

## Navigation, Reading and Library upgrade rerun — 2026-12-29

- Backend: `192 passed, 3 skipped, 19 warnings`; the three skips remain the existing optional audio/MFA/model-resource guards.
- New page-aware ingestion/API tests: `6 passed`.
- TypeScript/Vite production build: `PASS` (`86 modules transformed`).
- Full Playwright suite after adding the current-task scenarios: `8 passed`.
- Current-task visual matrix: Reading and Library at 1920×1080, 1440×900, 1366×768 and 390×844 in light mode, plus dark 1440×900; overflow assertions passed.
- Backend `/health`: `ok`; `/ready`: `ready`, PostgreSQL ready.
- No full-length authorized book PDF was available, so the application reports zero verified full-length books and preserves the 23 original project-owned booklets without fabrication.
- Evidence and detailed limitations: `NAVIGATION_READING_AND_LIBRARY_UPGRADE_REPORT.md`.
## Final restoration follow-up

Fresh targeted evidence is in docs/final/visual-restoration/. The current integration follow-up passed the authenticated browser suite 6/6, the full backend suite 189/3 skipped, and TypeScript/Vite. The live browser flow includes the current 23-book Library catalogue, PDF search/bookmark and mobile no-overflow. Physical Speaking microphone/STT and audible Listening checks remain MANUAL_CONFIRMATION_REQUIRED. See `BOOK_BASED_RAG_AND_ML_INTEGRATION_REPORT.md` for the live PostgreSQL, RAG and four-skill results.
