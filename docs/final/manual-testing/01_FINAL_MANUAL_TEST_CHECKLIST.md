# Final Manual Test Checklist

**Project:** IELTS-Coach V2 · **Student:** Sadiq Ullah · **Roll:** 34
**Baseline:** current final acceptance · **Approved HTML SHA-256:** `0747CF11713B3DA24CCF8F5CC69A54C8AAF971AF87C505945409B27EDBFDC741`

This checklist separates fresh automated evidence from tests that require the project owner’s physical interaction. No physical result is marked PASS without owner confirmation.

| Test ID | Module | Preconditions / steps | Expected result | Actual result / evidence | Status |
|---|---|---|---|---|---|
| ENV-01 | Environment | Check PostgreSQL, ports, database, Alembic | V2 services and DB are available | PostgreSQL 17 running; 5432 reachable; database `ielts_coach_v2`; head `0010_grammar_activity` | PASS |
| ENV-02 | Startup/API | Check `/health`, `/ready`, `/docs`, frontend, CORS | API and frontend communicate | `ok`, `ready`, docs 200, frontend 200, CORS origin `http://127.0.0.1:5174` | PASS |
| ENV-03 | Duplicate protection | Run both startup scripts while services are already active | Scripts refuse duplicate listeners | Backend 8001 and frontend 5174 guards rejected duplicate starts | PASS |
| AUTH-01 | Authentication | Register disposable learner | Account and token are created | HTTP 201 | PASS |
| AUTH-02 | Authentication | Repeat same registration | Duplicate is rejected | HTTP 409 | PASS |
| AUTH-03 | Authentication | Empty fields, wrong password, valid login | Validation and authentication are truthful | HTTP 422, 401, 200 | PASS |
| AUTH-04 | Profile | Read/update profile and preferences | Owned changes persist | Profile and preferences HTTP 200; target band updated | PASS |
| AUTH-05 | Ownership | Missing/invalid token and cross-user Tutor conversation | Access is denied | HTTP 401, 401, and 404 respectively | PASS |
| TEST-01 | Backend | Run complete `python -m pytest backend/tests` | Existing suite remains healthy | 190 passed, 3 skipped, 19 warnings | PASS |
| TEST-02 | Frontend | Run `npm run build` | TypeScript and Vite build succeed | 75 modules transformed | PASS |
| TEST-03 | Browser regression | Run `npm run test:e2e` | Existing live browser checks pass | 3 passed | PASS |
| VIS-01 | Visual regression | Capture required viewports, both themes, routes, and Tutor | No design regression/overflow/errors | 17 route captures; 0 console/page errors; no measured overflow | PASS |
| VIS-02 | Baseline comparison | Compare before/after dashboard images at 1440x1000 | Same viewport and approved design source | Before/after images are both 1440x1000; no frontend source diff from baseline | PASS |
| LIB-01 | Digital Library | Render first/middle/final pages for all shared books | All pages render with text layer | 19 books, 57/57 sampled pages rendered; zero text-layer failures | PASS |
| ML-01 | Research models | Run actual Phase 06 verification script | All supplied artifacts infer with safeguards | Three actual inferences; all remain research-only | PASS |
| AI-01 | AI Tutor | Run bounded two-turn conversation | Actual provider response or truthful failure | Turn 1 actual Ollama response; turn 2 truthful provider unavailable | BLOCKED |
| SPEECH-01 | Speaking | Owner grants mic, records, plays, submits, reopens History | Physical recording/STT/playback observed | Not available to headless automation | MANUAL_CONFIRMATION_REQUIRED |
| PHONEME-01 | Phoneme playback/recording | Owner hears playback and records a phoneme | Audible sound and saved recording observed | Browser capabilities exist; audible result not observed | MANUAL_CONFIRMATION_REQUIRED |
| LISTEN-01 | Listening audio | Owner hears question playback and confirms | Intended audio is audible | Synthetic playback path loaded; audibility not observed | MANUAL_CONFIRMATION_REQUIRED |
| EXAM-01 | Voice examiner | Owner completes full spoken follow-up cycle | Question, answer, STT, response, and history observed | Requires physical microphone and configured speech resources | MANUAL_CONFIRMATION_REQUIRED |

## Fresh evidence files

- `evidence/auth-acceptance-summary.json`
- `evidence/final-browser-summary.json`
- `evidence/tutor-acceptance-summary.json`
- `evidence/library-first-middle-final-summary.json`
- `evidence/before-dashboard-light-1440x1000.png` and `after-dashboard-light-1440x1000.png`
- `evidence/before-dashboard-dark-1440x1000.png` and `after-dashboard-dark-1440x1000.png`

## Navigation, Reading and Library upgrade supplement — 2026-12-29

| Test ID | Module | Actual result / evidence | Status |
|---|---|---|---|
| NAV-01 | Floating dock | Auto-hide/reveal handle, pointer-delay guard, route active state, More outside click and Escape dismissal passed in `navigation-reading-library-upgrade.spec.ts` | PASS |
| READ-01 | Reading workspace | Compact setup/passage selectors, live submission and Assessment Result capture passed | PASS |
| LIB-01A | Digital Library | Search/filter organization, truthful zero full-length state, collapsed Add PDF, reader book-map toggle and Reading focus passed | PASS |
| VIS-02A | Visual matrix | Current Reading and Library routes passed at 1920×1080, 1440×900, 1366×768 and 390×844; light captures plus dark 1440×900 captures were saved | PASS |
| ING-01 | PDF ingestion | Page-aware checksum/idempotency/provenance tests passed; no unauthorized full book was imported | PASS |

Current final automated counts: backend `192 passed, 3 skipped`; TypeScript/Vite `PASS`; full Playwright `8 passed`. Evidence files begin with `navigation-upgrade-`.
