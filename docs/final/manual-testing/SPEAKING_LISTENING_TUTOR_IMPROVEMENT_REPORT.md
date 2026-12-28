# Final Speaking, Listening and English Tutor Improvement Report

Date: 2026-12-28  
Scope: targeted functionality repair after the Phase 08 baseline  
Commit: `fix: repair speaking analysis listening playback and improve conversational English tutor`

## Scope and design protection

This correction is limited to the Speaking analysis state, Listening playback and question navigation, the English-teacher Tutor response path, and two targeted contrast fixes. The approved React shell, dashboard, original HTML file, API schemas, authentication, PostgreSQL records, research-model safeguards, sidebar, animations, and PDF reader were not redesigned or removed.

The approved HTML SHA-256 remains:

`31C06B748351AA5A9F3427116B6DA75BC3FBBB8C8ADBE91A082A8A52229FB496`

## Confirmed causes and fixes

### Speaking

The browser recording path now keeps the actual MediaRecorder MIME type and chooses a matching `.webm`, `.mp4`, or `.ogg` filename. If the backend cannot transcribe the upload, the captured File and preview remain available, the analysis state becomes `failed`, the exact API error remains visible, and the primary action becomes `Retry speaking analysis`. The optional transcript fallback remains available.

The current local environment still has no `WHISPER_MODEL_PATH` and no local Whisper weights. Groq is configured and verified for consented text requests and is available for consented Whisper requests, but no explicitly authorized audio fixture was present for this run. Therefore a live recorded upload is not claimed here. The UI and backend never substitute a fabricated transcript, score, or pronunciation result.

### Listening

Browser synthetic playback is now handled by one shared helper with voice loading, `onstart`, `onend`, `onerror`, timeout, cancellation, and retry-safe cleanup. A section is counted as played only after `onstart`; a browser playback error leaves the section available to retry.

The advanced four-section workspace, section practice, and legacy mock now display one question at a time. Answers remain in the existing account/session state, the timer continues, section playback disclosure remains visible, and navigation exposes the current section/question, overall question number, answered count, Previous, Next question, and final submission.

### English Teacher Tutor

The existing validated correction schema was retained and extended with optional `natural_alternative` and `roman_urdu_explanation` fields. Supported common learner patterns are corrected immediately with `source=rule_based_grammar` and `mode=english_teacher`; this is transparent deterministic teaching evidence, not a claim of LLM generation. The UI shows the original sentence, correction, explanation, optional natural alternative, Urdu, Roman Urdu, and evidence span in both the full Tutor and Tutor drawer.

The provider prompt now explicitly requires corrections only when evidence supports them and asks for structured fields. Recent conversation context is bounded to four messages/1,200 characters, and Ollama receives `keep_alive=10m` to reduce avoidable warm-up latency while preserving `qwen3:4b`, `OLLAMA_THINK=false`, and `OLLAMA_NUM_PREDICT=512`.

The light/dark user message bubble was changed from a dark background with fixed white text to theme-token control/ink colors. Listening answer/disclosure text was changed only where needed for readable contrast.

## Files changed for this correction

- `frontend/src/services/speechPlayback.ts`
- `frontend/src/pages/SpeakingVoiceExaminerRedesignPage.tsx`
- `frontend/src/pages/AdvancedListeningWorkspacePage.tsx`
- `frontend/src/pages/ListeningExaminerRedesignPage.tsx`
- `frontend/src/pages/ListeningMockExperienceRedesignPage.tsx`
- `frontend/src/pages/AITutorRedesignPage.tsx`
- `frontend/src/components/TutorDrawer.tsx`
- `frontend/src/types/api.ts`
- `backend/app/services/tutor_service.py`
- `backend/app/ai/ollama_service.py`
- `backend/tests/test_ai_tutor.py`

Existing Phase 08 manual acceptance documents and sanitized evidence were preserved in the same commit; no secret, recording, database, raw dataset, dependency directory, or model cache was added.

## Verification

- `npx tsc --noEmit`: passed.
- Vite production build using the native config loader and isolated temporary output: passed; 76 modules transformed.
- Focused Tutor run reached 11 passing test dots, including the five requested learner-sentence examples and the no-provider-call fast path; the Windows test process did not close cleanly after the assertions, so this is recorded as a runner limitation rather than a full-suite pass.
- The focused backend tests import the changed Tutor service successfully. A separate `compileall` attempt encountered existing Windows permission locks on stale `__pycache__` files; those generated caches were not changed.
- Existing Phase 08 baseline: backend 174 passed / 3 skipped, Playwright 3 passed, authenticated browser capture with zero console/page errors, and no measured horizontal overflow. The new full-suite rerun was bounded and interrupted after eight minutes without a summary.
- Existing live API health/readiness and PostgreSQL identity evidence remain valid.
- Fresh live Chromium check: one-question navigation, supported Tutor correction, and Speaking route all passed; 0 console errors and 0 page errors. Screenshots: `evidence/final-improvement-listening-question-1.png`, `evidence/final-improvement-tutor-correction.png`, and `evidence/final-improvement-speaking-retry-state.png`.

## Acceptance status and remaining physical checks

Automated acceptance remains conditional. The owner must still confirm, on the target Windows microphone/speaker setup:

1. Record, stop, preview, retry, and complete a Speaking upload after configuring a local Whisper model or an explicitly consented cloud STT provider.
2. Hear a Listening synthetic passage, confirm audibility, trigger a browser playback error/retry if applicable, and answer the one-question flow through final grading.
3. Hear the Tutor reply if voice is enabled.

No live STT or audible playback is reported as passed by automation alone. Phase 09 was not started.
