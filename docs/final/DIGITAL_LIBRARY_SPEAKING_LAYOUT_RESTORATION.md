# Digital Library and Speaking Layout Restoration

Date: 2026-12-28
Scope: targeted visual restoration only
Commit: `fix: restore original digital library and speaking layouts`

## Scope and protection

The approved React shell and the original HTML source were preserved. The approved HTML SHA-256 remains:

`31C06B748351AA5A9F3427116B6DA75BC3FBBB8C8ADBE91A082A8A52229FB496`

No root font size, CSS zoom, transform scaling, dashboard component, global design token, PDF reader, API contract, authentication flow, or database schema was changed. The three pre-existing modified manual-evidence PNGs were left unstaged.

## Digital Library

The active `/library` route now follows the approved reference sequence:

1. Digital Library heading and short description.
2. Search and fixed category filter card: All, Academic, General, Grammar, Vocabulary, Reading, Writing, Speaking, Listening, Pronunciation, and Saved.
3. Inline authenticated PDF upload card with title, file, subject, IELTS type, and rights confirmation controls.
4. Compact Recently opened / Continue reading entries with real page and percentage data.
5. Responsive catalogue using the existing authenticated PDF cover renderer.

Measured layout values:

- Catalogue: four columns at the standard desktop content width, three columns below 1050px, two columns below 760px, and one column below 480px.
- Cover preview: centered portrait container, `3 / 4` aspect ratio, capped at 148px desktop and 170px narrow mobile.
- Catalogue card: compact `p-3`, readable title/author/category, actual page count, real progress, and compact Read/Continue controls.
- Existing collection verified: 19 real catalogue cards. No cover image, page count, or Save capability was fabricated.
- Reader route and PDF.js reader were not modified.

## Speaking

The active `/speaking` route was returned to a compact cue-card flow without removing the live workflow:

- Heading is `Speaking: cue card`.
- Part 1, Part 2, Part 3, random topic, current prompt, cue points, question playback, and preparation timer remain available.
- The two-column redesign was removed from the active layout. A single-column, compact main recording workspace now contains waveform, recording controls, upload, retake, playback, analysis, retry, and transcript fallback controls.
- Assessment evidence, difficult phrases, saved attempts, recording playback, follow-up questions, transcript alignment, and uncertainty messaging remain in the existing component.
- Page-scoped CSS orders the cue card, main workspace, evidence memory, and history vertically. The waveform display is capped at 72px when inactive; mobile panel padding is 14px.
- Existing speaking API, STT/provider fallback, consent and research safeguards were not replaced or bypassed. The UI continues to disclose when actual audio or transcription evidence is unavailable.

## Evidence

The approved source and current application were captured at 1920x1080, 1440x900, 1366x768, 1280x720, and 390x844 for both Digital Library and Speaking. The 20 screenshots and manifest are under:

`docs/final/visual-restoration/library-speaking/`

The `approved-reference` images are from `ielts-coach-3d (1).html`; `after` images are from the authenticated V2 application.

## Verification

- `npm run build`: passed (`tsc --noEmit` and Vite production build).
- `node scripts/library_speaking_restoration_check.mjs`: passed; 19 cards, four desktop columns, cover ratio `1.333`, one Speaking workspace, no mobile overflow, zero console/page errors.
- `node scripts/final_restoration_regression.mjs`: passed; four dashboard summary cells, four dashboard skill cards, 44 phoneme lessons, one active Listening question, solid playback panel, Speaking workspace, and zero console/page errors.
- Screenshot capture: passed; 20 screenshots at all requested viewport sizes, zero console/page errors.
- Live backend/frontend ports were reused through the existing startup guards; no duplicate server was started.

Physical microphone permission, speaker audibility, and a real external speech-to-text response remain environment-dependent checks and were not represented as successful by this layout-only change.
