# Final Design and Functional Repair Report

Date: 2026-12-28
Scope: final frontend restoration and Speaking/Listening workflow repair
Status: **CONDITIONAL ACCEPTANCE — MANUAL AUDIO VERIFICATION REQUIRED**

## Scope and protection

This was a targeted restoration of the active React application. The approved
HTML file was not modified and its final SHA-256 remains:

31C06B748351AA5A9F3427116B6DA75BC3FBBB8C8ADBE91A082A8A52229FB496

The PostgreSQL database, authenticated records, PDF reader, Groq integration,
Ollama fallback, three research-model contracts, model evidence, uncertainty
gates, sidebar behavior, animations, colors, and API schemas were preserved.
Phase 09 was not started.

## Original CSS measurements used

The approved HTML was inspected directly. Its authoritative values include:

| Area | Approved value |
|---|---|
| Body | Inter/system sans, 15px / 1.65 |
| Display headings | Lora/Georgia, weight 600, line-height 1.2 |
| Heading sizes | h2 34px, h3 19px; mobile h2 28px |
| Main column | max-width 1100px in the approved sage/cream theme |
| Main spacing | gap 22px, vertical padding 40px 64px |
| Navigation | desktop rail is fixed/sticky; nav gap 1px, links 6px 12px |
| Cards | radius 10px, padding 24px, border/shadow tokens |
| Grids | minmax(210px, 1fr) with 18px gaps; dashboard uses four columns |
| Dashboard rhythm | chart height 180px; summary cells use compact padding |
| Library covers | portrait 3 / 4 aspect ratio |
| Responsive breakpoint | 760px |

The React shell keeps the approved V2 sage/cream/green/gold system and its
250px desktop fixed rail. No global root font-size, CSS zoom, or transform
scale was introduced.

## Implemented corrections

### Dashboard

- Kept the four summary cells and four equally sized skill cards in the
  approved dashboard shell.
- Removed the redundant skill-card Open action; the evidence-linked Start
  this exercise link remains.
- Added a truthful No recorded activity in this range yet message inside the
  existing chart geometry when the API returns no eligible events.
- Preserved the backend's local-time/date-boundary handling and actual values.

### Digital Library

- The active route now uses a compact bookshelf implementation with the fixed
  filters: All, Academic, General, Grammar, Vocabulary, Reading, Writing,
  Speaking, Listening, Pronunciation, and Saved.
- Filters are matched locally against actual book metadata, while the backend
  remains the source of the real 19-book catalogue and private uploads.
- Removed the oversized three-stat-card row and retained the counts as compact
  text.
- Kept the real authenticated PDF cover canvas thumbnails, portrait 3:4 cover
  constraint, title/author/page count, progress, and read/continue actions.
- Reduced surrounding action controls without changing the PDF reader.

### Phoneme Practice

- The active route now displays the selected lesson panel before the 44-card
  grid, so a learner does not have to scroll past all lessons to reach the
  selected content.
- Preserved all 44 lessons, 220 deterministic questions, English/Roman Urdu
  explanations, synthetic playback, browser recording, progress persistence,
  quiz retries, and research pronunciation safeguards.
- Kept the four-column desktop grid and compact selectable cards.
- Replaced non-unique list keys with composite keys; the post-change browser
  capture has zero React console warnings.

### Listening

- Preserved the existing one-question-at-a-time advanced workspace, section
  practice, and mock behavior, including answer persistence, timer continuity,
  scoring, history, and boundaries.
- Section changes now cancel active browser speech and reset playback state.
  Same-section Previous/Next navigation does not interrupt playback.
- Section-practice local audio now has an owned audio reference, end/error
  cleanup, URL revocation, and cleanup when changing modules or leaving the
  page.
- A failed playback attempt remains retryable and is not treated as played.

### Contrast audit

The active shell uses the approved-app root rather than the inactive legacy
app-shell selector. A scoped token rule was added so approved dark panels and
selected controls are not overridden by the shared white Panel surface. The
post-change computed Listening playback panel is recommendation green with
white text, and the refreshed after capture has zero console errors.

### Speaking

The existing final Speaking repair remains active and was live-regression
checked. The browser path keeps the actual MediaRecorder MIME type and
matching filename, preserves the captured Blob/File and preview after a
transcription failure, exposes bounded Uploading/Transcribing/Feedback/
Alignment/Failed states, and allows retry without fabricating a transcript or
score. The backend validates the multipart file, consent-gates external
Whisper, persists a successful recording and PracticeSession, and exposes the
saved attempt through History.

The exact remaining environmental boundary is provider availability: the local
workspace has no WHISPER_MODEL_PATH weights, and no owner-authorized audio
fixture or physical microphone recording was supplied for this run. The
configured Groq Whisper provider is available only after the existing
cloud_ai_consent preference is enabled. Therefore this report does not claim
live audio transcription success. The UI and backend correctly report the
failure stage and preserve the recording for retry.

## Visual evidence

Screenshots were captured with Playwright at 100% browser zoom:

- Approved reference: docs/final/visual-restoration/approved-reference/
- Before restoration: docs/final/visual-restoration/baseline/
- After restoration: docs/final/visual-restoration/after/
- Capture metadata: docs/final/visual-restoration/baseline-capture.json and
  docs/final/visual-restoration/after-capture.json

The after capture covers Dashboard, Digital Library, Phoneme Practice,
Speaking, Listening, Reading, Writing, Pronunciation Lab, Early Warning,
History, Grammar & Vocabulary, and AI Tutor at 1440x900. Dashboard, Library,
Phoneme Practice, Speaking, and Listening also have 390x844 evidence.

## Verification

| Check | Result |
|---|---|
| Approved HTML hash | PASS; exact expected SHA-256 |
| TypeScript | PASS; npx tsc --noEmit |
| Vite production build | PASS; 76 modules transformed using isolated output |
| Targeted browser regression | PASS; 4 summary cells, 4 skill cards, 19 library cards, 44 phoneme lessons, one active Listening question, persisted answer, Speaking route, mobile overflow |
| Browser console/page errors | PASS; 0 in targeted regression and existing Speaking/Listening/Tutor smoke |
| Existing live smoke | PASS; Listening one-question flow, Tutor correction UI, Speaking workspace |
| Backend targeted regression | PASS after repair: Phase 08 modules 5, live-fix tests 2, Listening 6, dashboard 2, library 4, Speaking examiner 1 |
| Real audio fixture test | SKIPPED by its explicit resource guard; no authorized fixture was present |
| Full backend suite | Attempted, but the Windows pytest process did not terminate cleanly after test output; no new full-suite count is claimed |

Historical Phase 08 acceptance remains documented as 174 passed and 3
resource-guarded skips. The current targeted tests and browser checks are the
fresh evidence for this restoration commit.

## Provider and model status

The previously verified Groq integration remains unchanged: Tutor
openai/gpt-oss-20b, Whisper whisper-large-v3-turbo, eight historical consented
Tutor turns averaging 799ms, grammar correction, Writing/Speaking feedback,
rate-limit handling, and Ollama qwen3:4b fallback. No key or private audio was
printed or committed.

The three trained research archives remain hash-verified and fail-closed.
Early warning, pronunciation, and Writing research inference remain
research-only, retain their evidence/provenance fields, and do not produce
official IELTS scores or unsupported pronunciation correctness claims.

## Owner confirmation required

On the target Windows microphone/speaker setup, the owner must still:

1. Enable microphone permission and record 10–20 seconds on /speaking.
2. Confirm audible preview, Analyze, actual transcript, feedback, and History.
3. On /listening, confirm audible passage playback, Previous/Next answer
   persistence, full scoring, and saved result.
4. Confirm the actual Tutor response latency in the local environment.

Until those physical checks are confirmed, acceptance remains conditional.

## Release archive

After the checks above, the sanitized release archive was regenerated and
inspected at release/IELTS-Coach-V2-Sadiq-Ullah-34.zip. Verification succeeded
with 581 files and 29,263,193 bytes. Its SHA-256 and size are recorded in
release/IELTS-Coach-V2-Sadiq-Ullah-34.zip.sha256. No active environment file,
private data, recording, database, dependency directory, cache, or model binary
was added.
