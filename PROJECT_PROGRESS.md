# Project progress

## Phase 01 — complete foundation

- Approved HTML copied unchanged and SHA-256 verified.
- Backend application, routers, schemas, models, services, speech/AI/ML interfaces, Alembic migrations, and relevant tests transferred selectively.
- Frontend source, active `App.tsx` route tree, API services, types, PDF.js integration, package definitions, and build configuration transferred without `node_modules` or build output.
- V2 ports prepared: backend `127.0.0.1:8001`, frontend `127.0.0.1:5174`.
- Separate PostgreSQL database configuration prepared as `ielts_coach_v2`; no database was created or migrated.
- Model ZIPs fingerprinted and manifests inspected without deserializing artifacts.

## Frontend redesign reconciliation — verified

The V2 source already contains the completed redesign slices through Phase 11.
The active route tree connects the shared shell to the dashboard, Writing,
Reading, Speaking, Listening, AI Personal Tutor, supporting learning pages,
mock hub, history/analytics, vocabulary, library, and research routes. Writing
is served by `WritingWorkspaceRedesignPage` and preserves separate local drafts,
revision-safe annotation requests, explicit correction application, task
minimums, mock navigation, submit/result handling, and evidence labels.

Frontend dependencies were installed from the lockfile without scripts. The
following checks passed sequentially on 2026-12-27:

- TypeScript (`tsc --noEmit`)
- Vite production build (`vite build`), 75 modules transformed
- Route/source smoke check for all active redesign route families

Port 8000 was checked and was free. Uvicorn was not started because no
frontend verification required the backend. No AI, speech, or research model
was loaded. `node_modules` and `dist` remain ignored and untracked.

## Phase 12 — approval-gated final acceptance

The remaining acceptance items require a separately approved live scope:
authenticated backend/database checks, real microphone and audio playback,
and optional model-backed inference. They must be run one at a time with a
port check and a memory check before any speech inference. No such services
were started in this recovery session.

## Phase 02 — approved React shell conversion

- Added the approved 3D landscape visual system as the active React application shell.
- Preserved existing protected routes, API services, learning modules, PDF.js integration, and model safeguards.
- TypeScript and elevated Vite production build passed; V2 preview is running on port 5174.
- Original approved HTML remains unchanged with its expected SHA-256.
- Full authenticated visual comparison and Playwright regression remain pending because the V2 backend/database is not configured and the current Playwright web-server setup conflicts with the required 5174 preview.

## Phase 03 — isolated database copy and live integration

- Created `ielts_coach_v2` by read-only `pg_dump`/`pg_restore` from the authorized existing `ielts_coach` database; the old database was not modified.
- Restored 20 public tables and 19 users at clone time; Alembic verified at `0010_grammar_activity (head)`.
- Started and verified the V2 backend on port 8001 with PostgreSQL readiness, authentication, profile persistence, and dashboard checks.
- Corrected the frontend API default from legacy port 8000 to V2 port 8001.
- Completed authenticated browser verification at all required viewports, including navigation, overflow, theme, and console checks.
- Backend pytest collection still requires a test `DATABASE_URL`; the disposable rerun was stopped after stalling and its temporary database was removed.

## Phase 03.1 — exact visual correction

- Corrected the active dashboard against the approved HTML’s measured layout, colors, typography, compact controls, recommendation card, Tutor pill, sidebar order, and responsive behavior.
- Preserved live API data, authentication, database integration, existing routes, and model safeguards.
- Captured original/before/after desktop, laptop, and mobile evidence under `docs/phase03_1/visual-comparison/`.
- Final TypeScript/build, target save, theme, Tutor, More navigation, console, and mobile overflow checks passed.

## Phase 05 — Phoneme Academy and Digital Library enhancement

- Added 44 original British-English classroom phoneme lessons and 220 deterministic quiz questions.
- Added English/Roman Urdu guidance, synthetic example playback, browser recording practice, filters, quiz explanations, and authenticated progress persistence using existing activity events.
- Added the original 11-page English Phonetics and Pronunciation handbook to the shared Digital Library.
- Preserved the existing 18 shared books, private PDF isolation, PDF.js reader, compact library cards, dashboard, sidebar, and research pronunciation gates.
- Focused tests, TypeScript, production build, live API acceptance, and mobile browser smoke passed.
- Physical microphone/speaker audibility and validated phoneme correctness remain evidence limitations; Phase 06 model integration was not started.

## Phase 06 — trained research model integration

- Integrated the three supplied Colab archives with manifest SHA-256 verification, lazy loading, sklearn compatibility handling, and explicit research-only activation gates.
- Added protected research inference contracts for OULAD early-warning, Task 2 writing, and 768-feature pronunciation artifact checks.
- Preserved the deterministic learner activity report, existing pronunciation practice, uncertainty safeguards, and live writing examiner.
- Actual artifact inference passed for all three models; focused tests cover hashes, contracts, minimum evidence, and fail-closed behavior.
- Added the Phase 06 integration documentation and completion report. Phase 07 was not started.

## Phase 07 — AI Tutor stabilization and system audit

- Fixed the floating Tutor's confirmed cancellation race that caused permanent loading after conversation initialization.
- Added truthful provider-unavailable handling, aligned bounded Tutor timeouts, retry controls, and whitespace input validation.
- Live Chromium smoke passed for registration, dashboard, Tutor greeting response, route navigation, Digital Library PDF opening/search/bookmark, mobile layout, overflow, and console checks.
- Backend focused regression passed; the full suite recorded 173 passed, 3 skipped, and one pre-existing missing phoneme calibration CSV blocker.
- Added the complete bug inventory, Tutor verification, regression, library, grammar/vocabulary, ML, security, performance, design, and Phase 07 completion reports. Phase 08 was not started.

## Phase 07.1 — remaining blocker resolution

- Added bounded Qwen3 Ollama settings (`OLLAMA_THINK=false`, `OLLAMA_NUM_PREDICT=512`) and verified an authenticated provider-generated Tutor response in 20.96 seconds.
- Documented the exact Groq environment keys and manual key-entry location without exposing credentials.
- Restored the exact ignored Phase 04 calibration holdout and residual CSVs from the read-only previous project after SHA-256, configuration, row-count, and speaker-disjointness checks; the calibration regression now passes.
- Added meaningful Playwright coverage for registration, approved navigation, Tutor UI, Reading, Grammar, Vocabulary, Phoneme Academy, Digital Library PDF actions, and mobile overflow. The suite passes 3/3 against the canonical 5174 frontend.
- Full backend regression passes 174 tests with 3 documented skips. TypeScript and Vite production build pass. Physical speech resources and Groq remain environment/user-dependent. Phase 08 was not started.
## Phase 08 — final acceptance and submission preparation

- Final proposal and teacher-requirement audit completed.
- Live API OpenAPI captured with 121 paths; PostgreSQL head verified at `0010_grammar_activity`.
- Backend regression: 174 passed, 3 skipped, 19 warnings; TypeScript/Vite build passed; existing Playwright suite 3 passed.
- Live browser acceptance captured 21 sanitized screenshots with zero console/page errors and no measured horizontal overflow.
- All 19 shared PDFs rendered through PDF.js; 18 ten-page booklets and the 11-page Phonetics handbook verified.
- Actual three-model inference rerun through `scripts/verify_phase06_inference.py`; research-only and uncertainty gates preserved.
- Final documentation, technical PDF, editable Mermaid diagrams, OpenAPI JSON, and sanitized release archive prepared under `docs/final/` and `release/`.
- Physical microphone, live speech-to-text, and audible playback remain explicitly manual/environment-dependent. Authorized Groq text integration is now verified with consent gating; no audio fixture was uploaded.

## Final manual testing and acceptance verification

- Fresh backend regression: 174 passed, 3 skipped, 19 warnings; TypeScript/Vite and Playwright 3/3 passed.
- Auth/ownership acceptance with disposable users passed; health/readiness, database identity, CORS, Alembic head, and duplicate startup guards passed.
- Fresh browser capture covered required desktop/mobile viewports, both themes, approved routes, and Tutor; 0 console/page errors and no measured overflow.
- PDF.js rendered first/middle/final samples for all 19 shared books (57/57); model archives were re-hashed and actual inference rerun.
- Tutor diagnostic recorded one actual Ollama response and one truthful provider-unavailable response.
- Added `docs/final/manual-testing/` with ten reports and sanitized evidence.
- Final Speaking/Listening/Tutor correction: recordings and previews are preserved after STT failure, MIME-safe filenames and retry states are used, and the current missing Whisper/Groq resources remain truthfully disclosed.
- Listening now uses retry-safe browser speech events and a one-question-at-a-time flow across the advanced, section-practice, and legacy mock workspaces while preserving answers, timers, scoring, and history.
- Tutor now provides immediate evidence-backed English-teacher corrections for supported learner patterns, optional natural alternatives/Roman Urdu, bounded context, and Ollama keep-alive. Only the reported Tutor and Listening contrast cases were changed.
- TypeScript and isolated Vite production build passed; focused Tutor assertions reached 11 passing test dots before the Windows runner hung during shutdown, so the new full suite is not claimed as passed. Physical audio/STT checks remain conditional; Phase 09 was not started.
- Overall status is `CONDITIONAL ACCEPTANCE — REMAINING VERIFICATION REQUIRED` pending owner-confirmed microphone, live speech-to-text, audible playback, and voice-examiner tests.
## Final frontend restoration and Speaking/Listening repair

- Preserved the approved HTML byte hash and active React design tokens; no root font-size, CSS zoom, transform scaling, redesign, or Phase 09 work was introduced.
- Restored compact active Dashboard, Digital Library, and Phoneme Practice geometry: honest empty chart state, fixed library filters, compact real 19-book cards, selected lesson before the 44-card grid, and unique React keys.
- Added section-change audio cancellation and local-audio cleanup to Listening while preserving one-question navigation, answer persistence, timers, scoring, and history.
- Fresh browser regression passed with 4 dashboard summary cells, 4 skill cards, 19 library cards, 44 phoneme lessons, one active Listening question, mobile no-overflow, and zero console errors.
- TypeScript and an isolated Vite build passed; targeted backend suites passed after the shared-PDF backup path correction.
- Fresh physical microphone, live Whisper transcription, and speaker audibility remain owner-confirmation requirements. The final report is docs/final/FINAL_DESIGN_AND_FUNCTIONAL_REPAIR_REPORT.md; Phase 09 was not started.

## Exact Digital Library and Speaking layout restoration

- Restored the active Digital Library to the approved sequence: heading, search/filter card, inline authenticated upload card, compact Recently opened section, and responsive catalogue.
- Preserved all 19 real shared PDF records and authenticated PDF cover rendering; catalogue uses four desktop columns with responsive three/two/one-column fallbacks and portrait 3:4 covers.
- Restored the active Speaking route to a compact cue-card workflow with a single-column main recording workspace, while retaining recording, upload, playback, STT/feedback, retry, transcript fallback, evidence, and history behavior.
- Captured approved-reference and after screenshots for Digital Library and Speaking at 1920x1080, 1440x900, 1366x768, 1280x720, and 390x844 under `docs/final/visual-restoration/library-speaking/`.
- Targeted browser restoration and cross-page regression passed with zero console/page errors and no mobile horizontal overflow; TypeScript and Vite production build passed.
- The approved HTML SHA-256 remains unchanged. Phase 09 was not started.

## Practical three-model website integration

- Added compact authenticated research controls to Study Plan (`/learning-plan`), Pronunciation Lab (`/pronunciation`), and Writing Task 2 (`/writing`) using the existing verified Phase 06 inference endpoints.
- Added model identifier, algorithm, input source, inference latency, and limitation fields to the shared research response contract.
- Preserved the OULAD fixed-cutoff support report, pronunciation `NOT_ENOUGH_EVIDENCE` gate, writing `NOT_VALIDATED` gate, and separation from Groq/Ollama feedback.
- Phase 06 runtime/API tests: 29 passed, 1 skipped; TypeScript and Vite build passed.
- The current approved `ielts-coach-3d (3).html` reference is hash-verified. No live microphone-to-Wav2Vec2 extraction or authorized OULAD row fixture was available; both limitations are explicitly exposed.
- Demonstration guide: `docs/final/THREE_ML_MODELS_LIVE_DEMONSTRATION_GUIDE.md`. Integration report: `docs/final/PRACTICAL_ML_WEBSITE_INTEGRATION_REPORT.md`.

## Professional library and navigation verification — 2026-12-29

- Added persisted Single page, Continuous, and Two-page book reader modes; current-page thumbnail, outline navigation, search match navigation, fit-page, restore-position, progress, fullscreen and reading-focus controls.
- Preserved the approved Study Desk archive hash `D2BEA7B8D92EC77C08729852AFC2BA769A3BA6E5EA0288CF79B2B9687341F5B0` and approved HTML hash `0747CF11713B3DA24CCF8F5CC69A54C8AAF971AF87C505945409B27EDBFDC741`.
- Verified that the workspace still contains 23 project-owned booklets and no four authorized 500+ page PDFs. No full-length pages or RAG documents were fabricated or imported; the exact owner-supplied files and provenance metadata remain blockers.
- Backend: 192 passed, 3 skipped, 19 warnings. Vite/TypeScript build passed. Complete Playwright regression: 8 passed, including the new live reader assertions. PostgreSQL `/ready` returned ready.
- Reports: `docs/final/PROFESSIONAL_LIBRARY_AND_NAVIGATION_REPORT.md` and `docs/final/PROFESSIONAL_PDF_READER_USER_GUIDE.md`.

## Exact supplied bottom navbar integration — 2026-12-29

- Replaced only the authenticated floating dock with the unchanged supplied `bottom-navbar.html` design, verified at SHA-256 `96AC4AE612DC252FCB49087EAA44ED1993E95923E0D014ABB96A9F19EB08B901`.
- Added React Router active state for nested Reading, Library/PDF reader, and More routes; preserved the supplied SVG icons, glide indicator, popup, auto-hide/reveal, theme variables, account controls, mobile safe area, and reduced-motion behavior.
- Captured reference/integrated navbar screenshots at 1920×1080, 1440×900, 1366×768, and 390×844 in light and dark themes.
- TypeScript/Vite passed with 87 modules transformed. Complete Playwright regression passed 9/9, including route highlighting, popup dismissal, account controls, duplicate-dock and content-obstruction checks.
- Report: `docs/final/BOTTOM_NAVBAR_INTEGRATION_REPORT.md`.

## Exact supplied bottom navbar integration — 2026-12-29

- Replaced only the authenticated floating dock with the unchanged supplied `bottom-navbar.html` design, verified at SHA-256 `96AC4AE612DC252FCB49087EAA44ED1993E95923E0D014ABB96A9F19EB08B901`.
- Added React Router active state for nested Reading, Library/PDF reader, and More routes; preserved the supplied SVG icons, glide indicator, popup, auto-hide/reveal, theme variables, account controls, mobile safe area, and reduced-motion behavior.
- Captured reference/integrated navbar screenshots at 1920×1080, 1440×900, 1366×768, and 390×844 in light and dark themes.
- TypeScript/Vite passed with 87 modules transformed. Complete Playwright regression passed 9/9, including route highlighting, popup dismissal, account controls, duplicate-dock and content-obstruction checks.
- Report: `docs/final/BOTTOM_NAVBAR_INTEGRATION_REPORT.md`.

## Navigation, Reading and Library upgrade — 2026-12-29

- Added an accessible auto-hide/reveal handle to the approved floating bottom dock, route-derived active states for nested routes, and deterministic More-menu dismissal on outside click, Escape, navigation, route change and collapse.
- Added the reusable `CollapsibleOptionPanel` and compact Reading setup/passage selectors; bounded Reading passage/question panels with independent scrolling while preserving answers, timers, flags, evidence, scoring and read-aloud routes.
- Organized Digital Library into complete-book and original-booklet sections, kept the compact search visible, moved category filters into a collapsible panel, and collapsed Add PDF by default. All 23 original project-owned booklets remain available.
- Added focused PDF reader controls for book-map collapse, optional context, fit width, reading focus, search, page navigation, bookmark/progress persistence and one-page-at-a-time PDF.js rendering.
- Added page-aware, checksum/idempotent private PDF ingestion manifests with actual page counts, failed extraction pages, chunk counts, provenance and authenticated status inspection. No unauthorized full-length books were added; the verified full-length collection remains empty until owner-authorized files are supplied.
- New live evidence: `docs/final/manual-testing/evidence/navigation-upgrade-*`. Full backend regression: 192 passed, 3 skipped; TypeScript/Vite passed; full Playwright: 8 passed; health/readiness passed with PostgreSQL ready.
- Detailed report: `docs/final/NAVIGATION_READING_AND_LIBRARY_UPGRADE_REPORT.md`. Overall status remains conditional only for previously documented physical audio/MFA/pronunciation resources and the unavailable authorized full-book files.

## Final pronunciation, ML and acceptance audit — 2026-12-29

- Verified the approved `ielts-coach-3d (3).html` SHA-256: `0747CF11713B3DA24CCF8F5CC69A54C8AAF971AF87C505945409B27EDBFDC741`.
- Verified all three supplied model archives and extracted artifact hashes; no model was replaced or retrained.
- Added non-sensitive ML execution IDs and artifact digest metadata, accurate loaded-runtime status, finite pronunciation input validation, and graceful verified-model load failures.
- Executed all three authenticated website controls and captured actual outputs with zero browser console/page errors.
- Full backend suite: 190 passed, 3 legitimate skips, 19 warnings. Full Playwright: 6 passed. TypeScript/Vite build: passed. Final browser capture: 21 screenshots, zero console/page errors, no horizontal overflow.
- `/health` and `/ready` passed with PostgreSQL readiness. Authenticated registration, login, ownership and Tutor acceptance passed; Tutor observed provider-unavailable handling followed by Ollama fallback.
- Final status: **CONDITIONAL ACCEPTANCE**. Real microphone/STT, physical playback, MFA assets, compatible Wav2Vec2 extraction and human-labelled pronunciation validation remain owner/environment blockers. No unsupported score or 100% completion claim is made.
- Final package: `docs/final/FINAL_PRONUNCIATION_ML_AND_ACCEPTANCE_REPORT.md`, `ML_MODELS_PRACTICAL_DEMONSTRATION_GUIDE.md`, `PRONUNCIATION_PIPELINE_TECHNICAL_GUIDE.md`, and `FINAL_MANUAL_ACCEPTANCE_CHECKLIST.md`.

## Phase 09 â€” book-based RAG and ML integration verification

- Preserved the approved frontend reference hash and existing source design.
- Expanded the original shared Digital Library from 19 to 23 booklets with four
  clearly labelled project-owned workbooks; no proprietary Cambridge material
  was introduced.
- Added idempotent, page-aware PDF ingestion, cited hybrid retrieval, metadata
  filters, private ownership isolation, and 185 protected book-linked exercises.
- Tutor, Writing, Reading, Speaking and Listening paths retain or persist book
  source citations without bypassing score or pronunciation evidence gates.
- Live PostgreSQL readiness passed. The live reindex produced 23 documents and
  461 chunks from the generated shared PDFs.
- Full backend regression: 189 passed, 3 skipped. TypeScript/Vite build passed.
  Playwright regression: 6 passed after correcting the verified stale Library
  empty-state assertion.
- Details and live results are in
  `docs/final/BOOK_BASED_RAG_AND_ML_INTEGRATION_REPORT.md`.

## Read-Aloud alignment evidence

- Added stable, evidence-limited Reading Read-Aloud alignment for accepted orthographic variants, missing/substituted/extra/repeated/out-of-order states, real offsets/timings, and explicit `NOT_ENOUGH_EVIDENCE` pronunciation status.
- Added interactive original-passage highlighting and selected-word evidence in the existing Read-Aloud workspace, plus persisted passage/word feedback in the existing session JSON so History result reopening survives refresh/login.
- Complete backend verification after this change: 186 passed, 3 skipped; TypeScript/Vite build passed. Playwright finished 5 passed, 1 failed; the failure is the known stale Digital Library assertion and the new Read-Aloud UI fixture passed.
- Full phoneme-level pronunciation detection remains manual/blocked: this task had no authorized real speech recording, no available MFA executable/models, and no compatible live Wav2Vec2 extraction runtime. See `docs/final/READ_ALOUD_PRONUNCIATION_ANALYSIS_REPORT.md`.

## Final four-skill practical repair

- Diagnosed live speech configuration: Groq Whisper `whisper-large-v3-turbo` is available; local Whisper, MFA, and Piper are not configured. Added explicit consent/local-model guidance without bypassing consent.
- Read-aloud stop finalization now creates immediate playback from the completed recording Blob.
- Academic bar-chart Task 1 visualization now uses grouped SVG bars, legend, exact-value table, and common percentage scale without changing catalog values.
- Listening Practice now exposes 24 original passages across foundation, intermediate, and advanced levels. Short practice reports accuracy without a band; the strict mock conversion remains separate.
- Verification: backend 183 passed/3 skipped, TypeScript/Vite passed, and live browser smoke passed. Physical audio/STT and the stale Digital Library Playwright assertion remain documented blockers.
- Report: `docs/final/FINAL_FOUR_SKILL_FUNCTIONAL_REPAIR_REPORT.md`.

## Complete band score integration

- Added a normalized persisted-session result contract with assessment identity/type, criterion scores, evidence summary, scoring method, score availability, and reopen route.
- Restored complete 40-item Reading Academic/General and Listening raw-score conversion estimates using track-specific, clearly labelled average IELTS guidance while preserving short-practice evidence labels.
- History and saved-result views now display the stored score/feedback context and reopen the same persisted result; Dashboard continues to read the latest eligible authenticated session automatically.
- Report: `docs/final/COMPLETE_BAND_SCORE_INTEGRATION_REPORT.md`.

## Speaking analysis crash repair

- Repaired nullable Speaking result rendering, added a recoverable result boundary, and made AudioContext/MediaRecorder cleanup idempotent across Speaking, read-aloud, Phoneme, alignment practice, and Tutor voice-input paths.
- Focused browser regression: 2 passed; full backend suite: 183 passed, 3 skipped; TypeScript/Vite build passed.
- Full Playwright remains conditional at 4 passed/1 stale Digital Library assertion failure. `/health` is healthy; `/health/ready` is not implemented. Physical microphone and live STT submission remain owner-authorized manual gates.
- Report: `docs/final/SPEAKING_ANALYSIS_CRASH_REPAIR_REPORT.md`.

## Practical three-model website integration

- Added compact authenticated research controls to Study Plan (`/learning-plan`), Pronunciation Lab (`/pronunciation`), and Writing Task 2 (`/writing`) using the existing verified Phase 06 inference endpoints.
- Added model identifier, algorithm, input source, inference latency, and limitation fields to the shared research response contract.
- Preserved the OULAD fixed-cutoff support report, pronunciation `NOT_ENOUGH_EVIDENCE` gate, writing `NOT_VALIDATED` gate, and separation from Groq/Ollama feedback.
- Phase 06 runtime/API tests: 29 passed, 1 skipped; TypeScript and Vite build passed.
- The current approved `ielts-coach-3d (3).html` reference is hash-verified. No live microphone-to-Wav2Vec2 extraction or authorized OULAD row fixture was available; both limitations are explicitly exposed.
- Demonstration guide: `docs/final/THREE_ML_MODELS_LIVE_DEMONSTRATION_GUIDE.md`. Integration report: `docs/final/PRACTICAL_ML_WEBSITE_INTEGRATION_REPORT.md`.
