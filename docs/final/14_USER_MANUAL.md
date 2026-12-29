# Student User Manual

## 1. Account and dashboard

Open the V2 frontend, choose **Create an account**, enter your name, email, password, and target band, then sign in. The dashboard shows your owned progress, practice rhythm, mistakes, vocabulary, reading progress, skill indicators, and next useful move. Use Profile and Preferences to update your target.

## 2. Practice modules

Use the fixed sidebar for Speaking, Reading, Writing, Listening, or Digital Library. Select a reviewed activity, answer or record, and submit once. Results explain whether a score is deterministic, a coaching estimate, or unavailable. Practice estimates are not official IELTS scores.

Speaking provides Part 1/2/3 topics, cue-card preparation, timers, recording, transcript/coaching feedback where resources are available, and history. Listening provides section navigation, labelled synthetic playback, answer persistence, deterministic grading, explanations, and saved attempts. Reading supports Academic and General Training content, passage evidence, deterministic grading, and read-aloud evidence. Writing supports task selection, editor, word count, draft analysis, feedback, and mock workflows.

## 3. Grammar and vocabulary

Open Grammar & Vocabulary. Grammar sessions keep legitimate written-answer formats and show explanations after submission. Vocabulary includes dictionary lookup, saved notebook words, flashcards/review, Urdu content where available, and quiz grading. If a translation is unavailable, the application says so instead of inventing one.

## 4. Phoneme Academy and Pronunciation Lab

Phoneme Academy contains 44 lessons and 220 deterministic quiz questions with English and Roman Urdu guidance, example words, sentences, synthetic playback, and browser recording practice. Quiz accuracy is learning evidence, not proof of pronunciation correctness. Pronunciation Lab shows general dataset-based practice priorities and honest evidence status. `Not enough evidence` means the supplied research calibration does not support a personal score range or weakness claim.

## 5. Library and reader

Digital Library shows compact cards for shared original booklets and any private rights-cleared uploads. Choose **Read now**, then use PDF.js controls for previous/next page, page number, zoom, rotation, fullscreen, search, bookmarks, notes, highlights, and continue reading. Private uploads remain tied to your account; confirm you have the right to store a PDF.

## 6. Study plan, history, and Tutor

Study Plan and early warning shows transparent support reasons based on records before a selected cutoff. History shows owned attempts and mistakes. Open the floating **Ask Tutor** button or Full Tutor, type an IELTS question, and send. The local provider may take several seconds; a timeout is shown with retry rather than a fabricated response. Voice input requires browser microphone permission.

Completed Reading and Listening assessments show raw accuracy and labelled estimated bands when the supported full-test evidence is present. Writing and Speaking show criterion feedback and withhold unsupported bands. Saved results appear automatically in Dashboard and History and can be reopened without recalculation.

## 7. Theme and sign out

Use the theme button in the sidebar or mobile bar to switch light/dark mode. Choose **Sign out** when finished. Never share your password, token, private recording, or uploaded PDF.

## Screenshot guide

Actual sanitized screenshots are in `screenshots/`, including `03-dashboard-light.png`, `05-speaking.png`, `10-phoneme-academy.png`, `15-digital-library.png`, `19-library-reader.png`, and `21-mobile-dashboard.png`.

For the final hardware acceptance procedure, see `manual-testing/02_PHYSICAL_HARDWARE_VERIFICATION.md`. Physical audio observations are intentionally separate from automated browser evidence.

## Three trained ML demonstrations

Open Study Plan → **ML Research Prediction** for the OULAD classifier, Pronunciation Lab → **ML Pronunciation Research** for the 768-value acoustic feature demonstration, and Writing Task 2 → **Run ML Research Estimate** for the TF-IDF + Ridge model. These controls show execution metadata and research limitations. They are not official IELTS scoring and do not update Dashboard skill cards. Follow `ML_MODELS_PRACTICAL_DEMONSTRATION_GUIDE.md`.
## Final compact layout and voice workflow notes

The Dashboard keeps its four summary cells and four skill cards; a blank practice rhythm is an honest no-activity state. Digital Library filters are fixed to All, Academic, General, Grammar, Vocabulary, Reading, Writing, Speaking, Listening, Pronunciation, and Saved, and the directory keeps the real compact book covers. Phoneme Practice keeps all 44 lessons and places the selected lesson before the grid.

Listening displays one active question at a time. Use Previous and Next question to review answers; answers remain selected and the timer continues. Section changes clean up playback, and browser synthetic audio is labelled as synthetic. Speaking preserves a failed recording for retry. Actual transcription and audible playback still require microphone/speaker confirmation and an authorized consented provider or configured local Whisper resource.

### Final practical repair notes

Listening Practice now exposes 24 original passages across three difficulty levels. Practice accuracy is deliberately shown without a band; use the separate 40-question mock for the documented conversion. Writing Academic Task 1 charts include grouped bars, a legend, and an exact-value table. Groq Whisper use requires the existing cloud-audio consent setting.

### Speaking result safety

If audio evidence is incomplete, Speaking results show `Not available` for unsupported metrics and preserve the available transcript/feedback. The page keeps the recording for retry and does not invent a band. Browser recording cleanup is safe across stop, retake, navigation, and repeated attempts; physical microphone and live STT still require permission and an available provider.

### Reading Read-Aloud evidence

Read-Aloud compares the recognized transcript with the selected passage. Passage colors show matched transcript words, substitutions or extra words, omitted words, uncertain evidence, and repeated words. Select a colored word to inspect expected text, recognized text, category, timing, and available playback/retry actions. Transcript comparison is not a pronunciation score: pronunciation remains `NOT_ENOUGH_EVIDENCE` unless a separately validated acoustic pipeline is available. Saved read-aloud attempts reopen from History with the original passage and word evidence.

### Navigation, compact Reading and Library reader

The floating bottom dock can be collapsed with its accessible handle and reveals again on pointer entry or explicit tap. `More` closes on outside click, Escape, navigation, or route change. The highlighted item is based on the current route, so nested Reading, Library and More pages retain their parent selection.

Reading setup and passage selection are compact collapsible panels. The active passage and question remain usable with independent scrolling for long text; answers, timer, flags, evidence and submission are unchanged. Digital Library keeps search visible, places category filters in a collapsible panel, separates verified full-length books from the original IELTS-Coach booklets, and keeps Add PDF closed until requested. In the reader, use the book map toggle, Fit width, Reading focus, PDF search, page controls, zoom, bookmarks, notes and fullscreen. Only the selected PDF page is rendered at a time.

The current deployment has 23 original project-owned booklets and no owner-authorized full-length book PDFs. Do not treat the booklet catalogue as commercial books. A complete book can be added only with a PDF and redistribution/license provenance that the owner is authorized to provide.

### Floating navigation dock

The bottom dock provides Dashboard, Speaking, Reading, Writing, Listening, and Digital Library. Reading and PDF reader pages keep the Reading and Digital Library highlight. Open More for Mock test, Phoneme practice, Pronunciation lab, Study plan and early warning, History, Grammar & Vocabulary, Theme, Profile and Preferences, and Sign out. On desktop it hides after inactivity and returns when the pointer reaches the bottom edge; use the reveal arrow or keyboard focus when needed. On mobile it remains in the safe-area position. See `BOTTOM_NAVBAR_INTEGRATION_REPORT.md` for the visual verification matrix.

### Professional reader modes

The reader also supports Single page, Continuous, and Two-page book modes. Use the current thumbnail and Contents list in Book map, Previous/Next match after a PDF search, Fit page, Restore position, and the Reading progress indicator. Page, zoom, mode, chapter, reading status, and saved position persist for the authenticated book. Continuous uses a bounded three-page window and Two-page book pairs adjacent pages on wide screens; the reader does not render a whole large PDF at once. See `PROFESSIONAL_PDF_READER_USER_GUIDE.md` for the complete workflow.
# Three trained ML research demonstrations

The Study Plan, Pronunciation Lab, and Writing Task 2 pages contain compact research-only controls for the three verified trained artifacts. Use `THREE_ML_MODELS_LIVE_DEMONSTRATION_GUIDE.md` for the exact steps. These outputs are experimental, separate from Groq coaching, and never official IELTS scores.
