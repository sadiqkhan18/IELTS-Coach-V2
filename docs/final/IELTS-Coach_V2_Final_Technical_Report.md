# IELTS-Coach V2
## AI-Powered IELTS Preparation System

**Author:** Sadiq Ullah
**Roll Number:** 34
**Report:** Final technical acceptance and submission report
**Active project:** `D:\IELTS-COACH-V2`

## Abstract

IELTS-Coach V2 is an AI-assisted IELTS preparation system combining an approved React interface, a typed FastAPI backend, PostgreSQL persistence, deterministic practice workflows, an AI Tutor, speech-oriented evidence services, a protected Digital Library, and three separately gated research model integrations. Phase 08 performed final acceptance, documentation, and release preparation. The system was verified against the live local stack without redesigning the approved dashboard or activating unvalidated research models.

## Introduction and problem statement

IELTS learners need repeated practice, clear feedback, progress history, vocabulary support, and a study plan that does not overstate weak evidence. Fragmented tools make it difficult to connect attempts to recommendations or preserve learner-owned records. IELTS-Coach V2 addresses this with one authenticated workspace for Speaking, Listening, Reading, Writing, Grammar, Vocabulary, Phoneme Academy, Digital Library, History, Study Plan, and AI Tutor functions.

## Objectives and approved scope

The implemented scope covers four-skill practice, deterministic scoring where content supports it, bounded AI coaching, progress persistence, an evidence-aware pronunciation workflow, strict fixed-cutoff early-warning support, and a Digital Library reader. The approved 3D visual language, fixed sidebar, themes, responsive behavior, compact secondary pages, library cards, and Tutor launcher are protected. Research models are demonstrated as research, not official scoring.

## Requirements and architecture

The original proposal was found at `D:\dataset\IELTS-Coach_Project_Proposal_Sadiq_Ullah.pdf` and audited without modification. The implementation and teacher requirement matrices are in `02_REQUIREMENT_TRACEABILITY_MATRIX.md` and `03_TEACHER_REQUIREMENTS_VERIFICATION.md`.

The browser uses React 19, TypeScript, Vite, Tailwind CSS, React Router, native Fetch, and the existing CSS animations. FastAPI provides Pydantic contracts, authentication, module routers, OpenAPI, and health/readiness endpoints. SQLAlchemy and Alembic connect to PostgreSQL 17. The current Alembic head is `0010_grammar_activity`. Mermaid sources in `diagrams/` describe the overall system, authentication, practice flows, Tutor, ML pipelines, Library, and actual database relationships.

```text
Browser (approved React UI)
        | native Fetch + Bearer token
FastAPI routers/services
  | PostgreSQL / SQLAlchemy / Alembic
  | Ollama qwen3:4b (optional Groq)
  | speech services and gated research models
```

## Database design

The current schema contains 20 tables: users, student_preferences, practice_sessions, grammar_practice_sessions, diagnostic_assessments, learning_activity_events, tutor_conversations, tutor_messages, student_vocabulary, vocabulary_reviews, vocabulary_quiz_attempts, cloud_ai_usage, library_books, library_reading_progress, library_bookmarks, library_notes, library_highlights, library_collections, library_collection_items, and alembic_version. User-owned records are scoped by foreign keys and service-level ownership predicates. The full table/relationship summary and editable ERD are in `05_DATABASE_SCHEMA_AND_ERD.md` and `diagrams/07_erd.mmd`.

## Functional modules

Speaking supports Parts 1–3, cue cards, preparation/speaking timers, browser recording, transcript/coaching paths, and history. Listening supports reviewed tests, four sections, labelled synthetic playback, persisted answers, deterministic grading, explanations, and history. Reading supports Academic and General Training tracks, passage selection, scoring, evidence, and read-aloud analysis. Writing supports task catalogues, essay editing, word count, draft analysis, AI coaching, mock workflows, and history. Practice results feed dashboard and History APIs.

Grammar preserves supported question formats and deterministic explanations. Vocabulary provides dictionary/notebook/review/quiz workflows and does not fabricate unavailable translations. Phoneme Academy contains 44 lessons and 220 deterministic questions with English/Roman Urdu guidance, synthetic example playback, recording practice, progress, retry, and completion. The Digital Library contains 23 shared original booklets and an authenticated PDF.js reader with page navigation, zoom, search, bookmarks, notes, highlights, and progress. The current RAG index reports 23 documents, 461 chunks and 185 book-linked exercises. The Tutor has a floating drawer and full page, persisted conversations, quiz/action contracts, retry/error states, and a real local provider path.

## Authentication, privacy, and ownership

Registration and login issue Bearer tokens after password hashing. Protected routes load the current user and scope learner data. Library private uploads require rights confirmation, validate PDF content, enforce quotas, use generated storage keys, and return no-store authenticated PDF responses. Research endpoints require authentication and retain model evidence/uncertainty fields. The release excludes secrets, private learner records, recordings, private uploads, and databases. These controls are documented in `12_SECURITY_AND_PRIVACY_REPORT.md`.

## Datasets and preparation

The early-warning artifact uses OULAD activity with a strict day-30 window and 13 features. The pronunciation artifact uses SpeechOcean762, frozen Wav2Vec2 layer-6 features, 768-dimensional embeddings, MFA boundaries, and speaker-disjoint partitions. The writing artifact uses an IELTS Writing Task 2 dataset with 8,049 original rows, 8,013 eligible rows, audited publisher-provided labels, group-disjoint splits, TF-IDF, linguistic features, and Ridge regression. Raw data is not in the release.

## Algorithms, evaluation, and safeguards

The early-warning Random Forest reports holdout accuracy 0.614515, precision 0.524663, recall 0.570285, F1 0.546524, false-positive rate 0.355087, ROC-AUC 0.658323, and PR-AUC 0.570001. OULAD-to-IELTS transfer is not validated.

Pronunciation reports MAE 0.1886, RMSE 0.3335, R² 0.0796, Pearson 0.2998, and Spearman 0.2973. Calibration group coverage is 99.3825%, speaker coverage 90.4%, mean interval width 1.20924, and width-eligible intervals 0. The product therefore returns `NOT_ENOUGH_EVIDENCE` and does not claim personal weakest phonemes.

Writing reports MAE 1.102988, RMSE 1.326134, R² 0.209713, Pearson 0.539758, Spearman 0.439270, QWK 0.401529, within 0.5 band 25.8038%, and within 1 band 49.7939%. Calibration is not eligible and examiner provenance is not independently certified. All three actual archives were loaded and inferred without retraining. `production_activation` remains false.

## Fixed-cutoff support

The live early-warning support report is rule-based and separate from the OULAD classifier. It converts the selected local cutoff to UTC, excludes activity and scores at or after the cutoff, excludes missing score availability timestamps, reports eligible counts and days inactive, and provides transparent support reasons/recommendations. It does not fabricate a future score or map the learner into the OULAD classifier.

## AI Tutor

The configured providers are Groq `openai/gpt-oss-20b` and Ollama `qwen3:4b`, with `OLLAMA_THINK=false` and `OLLAMA_NUM_PREDICT=512`. The current authenticated Tutor acceptance made two turns: one truthful `provider_unavailable` response and one actual `ollama:qwen3:4b` response in 35.31 seconds. Groq is configured, but the current status probe could not verify reachability; no unsupported live Groq claim is made. The UI preserves immediate user-message display, provider metadata, uncertainty, timeout errors, and retry.

## Testing and final acceptance

The historical Phase 08 baseline was 174 passed and 3 skipped. The current full backend suite is 190 passed and 3 skipped; TypeScript/Vite and the complete Playwright suite (6 tests) pass. The current live browser capture produced 21 sanitized screenshots at desktop and mobile sizes, all captured routes measured without horizontal overflow, and the run had zero console/page errors. It covered login, registration, both themes, the six primary links, six More links, Phoneme lesson/quiz, Library reader, Tutor drawer, and mobile dashboard. The full acceptance table is in `11_TESTING_AND_ACCEPTANCE_REPORT.md`.

### Speaking crash and audio lifecycle repair

The final Speaking repair guards nullable feedback metrics, adds a recoverable result boundary, and centralizes finite-number formatting. AudioContext references are cleared before close, and MediaRecorder/MediaStream cleanup is idempotent across Speaking, read-aloud, Phoneme, alignment practice, and Tutor voice input. The focused regression passed 2/2, the backend suite passed 183/3 skipped, and the production build passed. The full browser suite remains 4 passed with one stale Digital Library copy assertion. Physical audio/STT remains manual and no fabricated live score is claimed.

Physical microphone permission, live speech-to-text, and audible playback were not observed in the headless run. Browser recording and unavailable-state code paths remain implemented, but those hardware outcomes are reported as manual rather than passed.

The subsequent final manual-testing pass refreshed the automated evidence and recorded a conditional acceptance: the owner must still confirm physical microphone, audible playback, live STT, and a complete voice-examiner cycle. The detailed checklist and evidence are in `manual-testing/`.

## Release and installation

The installation guide uses `scripts/start_backend.ps1` and `scripts/start_frontend.ps1`, which use the V2 working directory and protect against duplicate listeners. The sanitized ZIP contains source, migrations, manifests, tests, startup scripts, shared educational PDFs, final docs, diagrams, API JSON, and model instructions/fingerprints. It excludes secrets, private data, raw datasets, model binaries/caches, and dependencies that should be installed locally.

## Conclusion

IELTS-Coach V2 is ready for final local submission for its documented scope. The system’s strongest guarantees are deterministic practice persistence, authenticated ownership, evidence-aware research integration, honest uncertainty, and preservation of the approved frontend. The remaining work is environment-dependent hardware/provider validation and future research validation, not an unreported production claim.

## References

1. Sadiq Ullah, *IELTS-Coach Project Proposal*, authorized local PDF at `D:\dataset\IELTS-Coach_Project_Proposal_Sadiq_Ullah.pdf`.
2. OULAD research dataset and supplied Phase 06 model manifest.
3. SpeechOcean762 research dataset and supplied Phase 06 pronunciation manifest.
4. `chillies/ielts-writing-task2-essays`, license and provenance as recorded in the supplied writing manifest.
5. `facebook/wav2vec2-base-960h`, used only as the frozen feature extractor recorded by the supplied artifact.
6. Project phase reports and generated `docs/final/openapi.json`.
## Final restoration addendum

The approved HTML SHA-256 is `0747CF11713B3DA24CCF8F5CC69A54C8AAF971AF87C505945409B27EDBFDC741` for `ielts-coach-3d (3).html`. The active routes use explicit component geometry rather than root font changes, CSS zoom, or transform scaling. The final pass added compact Dashboard empty-state handling, fixed Digital Library filter labels/local matching and compact real-book cards, selected-lesson-first Phoneme Practice, Listening section playback cleanup, and a shared-PDF repair backup path derived from the resolved file.

Fresh checks: TypeScript passed, Vite passed with 76 transformed modules, targeted Playwright regression passed with zero console errors, the existing Speaking/Listening/Tutor smoke passed, and the affected backend test groups passed. No authorized audio fixture was present, so live Whisper transcription and physical playback remain conditional. Research models and Groq safeguards are unchanged.

## Current final pronunciation, ML and acceptance addendum — 2026-12-29

The current full backend suite passed `190` tests with `3` legitimate skips and `19` warnings. TypeScript and Vite production build passed. The complete Playwright suite passed `6/6`. The final browser capture produced 21 sanitized screenshots with zero console/page errors and no horizontal overflow. Authenticated API acceptance passed registration, login, profile/preferences, protected-route and cross-user ownership checks.

All three supplied model archives were present, ZIP integrity was enumerated, and extracted SHA-256 values matched manifests. Authenticated website controls executed actual early-warning, writing and pronunciation artifact inference and now display execution IDs, artifact digest prefixes and latency. Pronunciation remains feature-vector-only with `NOT_ENOUGH_EVIDENCE`; no live microphone-to-Wav2Vec2 result or scientific production score is claimed.

Current status is **CONDITIONAL ACCEPTANCE** because MFA/resources, the exact compatible Wav2Vec2 runtime, an authorized real-speech evaluation set, and owner-confirmed microphone/speaker observations remain unavailable. See `FINAL_PRONUNCIATION_ML_AND_ACCEPTANCE_REPORT.md` and `FINAL_MANUAL_ACCEPTANCE_CHECKLIST.md`.

## Professional Library and Navigation addendum — 2026-12-29

The authenticated React frontend now exposes a bounded PDF reader with Single page, Continuous, and Two-page book modes, outline/page navigation, a current-page thumbnail, text search match navigation, fit-page/fit-width, progress and restore position, fullscreen, and a focus mode that temporarily hides the dock and Tutor launcher. The existing authenticated library progress, bookmark, note, highlight, vocabulary, and RAG ownership contracts remain in use. The compact Reading and Library changes preserve the approved Study Desk layout and visual tokens.

The supplied Study Desk archive and `ielts-coach-3d (3).html` hashes were rechecked and remain exact. The workspace contains 23 project-owned IELTS-Coach booklets but no four rights-cleared PDFs of at least 500 pages. No full-length book, page, citation, or RAG document was fabricated; four complete authorized files with provenance remain required before that collection can be claimed.

The current verification is 192 backend tests passed with 3 skips, a passing TypeScript/Vite production build, and 8/8 Playwright tests passed. `/health` and PostgreSQL `/ready` both passed. The Windows Node EPERM was isolated to managed-sandbox directory creation; the native Vite config-loader build path succeeds and browser testing succeeds with the required elevated filesystem access. Physical audio/provider and owner-supplied-book gates remain conditional.

## Final four-skill repair addendum

The final practical repair report is `docs/final/FINAL_FOUR_SKILL_FUNCTIONAL_REPAIR_REPORT.md`. It records the STT consent diagnosis, read-aloud finalization repair, readable grouped Task 1 visualization, 24-passage Listening Practice bank, short-practice band safeguard, and verified test results. The supplied approved HTML remains unchanged; physical microphone, audible playback, and real provider submission remain conditional evidence gates.
