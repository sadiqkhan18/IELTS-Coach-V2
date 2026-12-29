# Project Release Manifest

## Archive

`release/IELTS-Coach-V2-Sadiq-Ullah-34.zip`

The external checksum/size sidecar is `release/IELTS-Coach-V2-Sadiq-Ullah-34.zip.sha256`.

The archive is built from a sanitized allowlist and excludes active `.env` files, learner databases, password hashes, tokens, recordings, private uploads, raw datasets, `node_modules`, virtual environments, browser caches, temporary test output, model binaries, and model caches. It includes source, migrations, dependency manifests/locks, `.env.example` files, startup scripts, tests, original educational content/shared PDFs, final reports, editable diagrams, generated OpenAPI, model manifests/instructions, and verification scripts.

## Verification checklist

- [x] ZIP contents list contains no `.env`, `node_modules`, `*.joblib`, database backup, recording, or private upload.
- [x] Required `backend/app`, `backend/alembic`, `frontend/src`, tests, scripts, `docs/final`, and shared library PDFs are present.
- [x] The archive extracts into a temporary directory without overwriting the active project.
- [x] The extracted documentation includes the OpenAPI JSON, diagrams, screenshots, and technical PDF.
- [ ] Model archives remain preserved at the authorized external path and are supplied by fingerprint/import instructions rather than copied blindly.

## Manual-testing supplement

Fresh evidence and the owner-confirmation gate are in `docs/final/manual-testing/`. The release is conditionally accepted until physical microphone/audio checks are confirmed; no unverified hardware result is presented as PASS.

## Source checkpoint

The old project `D:\IELTS PROJECT` is read-only reference material. The active V2 tree is the only implementation/release source. The authoritative approved HTML is `ielts-coach-3d (3).html` with SHA-256 `0747CF11713B3DA24CCF8F5CC69A54C8AAF971AF87C505945409B27EDBFDC741`; it remains byte-identical to the supplied reference.

## Three-model website integration

The sanitized release documentation includes `PRACTICAL_ML_WEBSITE_INTEGRATION_REPORT.md` and `THREE_ML_MODELS_LIVE_DEMONSTRATION_GUIDE.md`. Model binaries remain excluded from the release archive; extracted artifact fingerprints and setup/inference instructions are documented. The external model archive path named by the owner was not present in this workspace, and no replacement archive was created.
## Final restoration evidence

The restoration report is docs/final/FINAL_DESIGN_AND_FUNCTIONAL_REPAIR_REPORT.md. Visual evidence is under docs/final/visual-restoration/ with approved-reference, baseline, and after captures plus JSON metadata. The active source preserves the approved HTML hash, 23 real shared original PDFs, research-model safeguards, and ignored credentials. The final browser regression and isolated production build passed; physical microphone, live STT, and audible playback remain owner-confirmed manual gates. Do not package backend/.env, private data, recordings, caches, or build-check output.

Read-Aloud alignment evidence and its limitations are documented in `READ_ALOUD_PRONUNCIATION_ANALYSIS_REPORT.md`. The release preserves transcript alignment and interactive History reopening, but does not claim phoneme correctness without an available, validated acoustic pipeline and authorized real-audio verification.

## Complete band score integration

See `docs/final/COMPLETE_BAND_SCORE_INTEGRATION_REPORT.md`. The report documents raw-score conversion, persisted result contracts, Dashboard/History consistency, evidence gates, and current verification limitations. Regenerate the sanitized archive after the integration commit.

## Speaking analysis crash repair

See `docs/final/SPEAKING_ANALYSIS_CRASH_REPAIR_REPORT.md`. It records the nullable metric guard, recoverable result boundary, idempotent audio cleanup, focused regression, captured screenshots, and remaining hardware/readiness/stale-test blockers.

## Frontend replacement verification

See `docs/final/FRONTEND_REPLACEMENT_VERIFICATION_REPORT.md` for the approved-reference hash and visual comparisons. The stale Playwright Library assertion was corrected after verifying the current live catalogue heading; the final six-test browser regression passes.

## Book-based RAG and ML integration

See `docs/final/BOOK_BASED_RAG_AND_ML_INTEGRATION_REPORT.md` for the 23-book
inventory, page-aware PDF ingestion, cited retrieval, exercise bank, live
PostgreSQL checks, model preservation and remaining hardware/cloud limits.

## Navigation, Reading and Library upgrade

See `docs/final/NAVIGATION_READING_AND_LIBRARY_UPGRADE_REPORT.md` for the
verified dock lifecycle, route-aware active states, compact Reading panels,
focused PDF reader, page-aware upload ingestion manifests, current 23-booklet
inventory, screenshot evidence, and the explicit absence of owner-authorized
full-length book files. The new report and navigation/Reading/Library evidence
are included in the next sanitized release archive; temporary Playwright output,
private data and cache markers are excluded.

## Final pronunciation/ML acceptance package

The release documentation now includes `FINAL_PRONUNCIATION_ML_AND_ACCEPTANCE_REPORT.md`, `ML_MODELS_PRACTICAL_DEMONSTRATION_GUIDE.md`, `PRONUNCIATION_PIPELINE_TECHNICAL_GUIDE.md`, and `FINAL_MANUAL_ACCEPTANCE_CHECKLIST.md`. The current acceptance status is Conditional Acceptance: real microphone/STT, MFA, compatible Wav2Vec2 extraction and independently labelled pronunciation validation remain blocked and are not represented as passed.

## Professional Library and Navigation

See `PROFESSIONAL_LIBRARY_AND_NAVIGATION_REPORT.md` and `PROFESSIONAL_PDF_READER_USER_GUIDE.md`. The release source preserves the approved reference hashes and adds bounded reader modes, progress restore, thumbnails, outline/search navigation, fullscreen/focus controls, and the compact navigation/Reading/Library workflows. The current source inventory contains 23 project-owned booklets and no authorized four-book 500+ page collection; missing owner-supplied PDFs and provenance are explicitly reported. Regenerate the sanitized archive after this verified documentation/source checkpoint; private data, model binaries, caches, and temporary Playwright output remain excluded.

## Exact supplied bottom navbar

See `BOTTOM_NAVBAR_INTEGRATION_REPORT.md`. The unchanged `bottom-navbar.html` source hash is `96AC4AE612DC252FCB49087EAA44ED1993E95923E0D014ABB96A9F19EB08B901`; the React integration preserves its geometry, SVG icons, glide indicator, popup, auto-hide/reveal, theme mapping, and account controls. Reference/integrated visual captures and the 9-test browser verification are included in the next sanitized release checkpoint.
