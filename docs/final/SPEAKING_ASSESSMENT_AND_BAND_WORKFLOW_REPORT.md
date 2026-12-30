# Speaking assessment and band workflow verification

Date: 2026-12-30

## Outcome

The Speaking workflow now preserves a saved recording and updates its existing
history row during reanalysis. It reports criterion-level coaching signals for
the evidence that is available, records an exact score-unavailable reason, and
withholds the overall Speaking band until all four required criteria have
validated evidence. No pronunciation score was fabricated from a transcript,
pace, word alignment, or MFA timing boundary.

The approved frontend design was not redesigned. The changes are limited to
evidence/status text, a reanalysis action in the existing Speaking history
card, persistence behavior, runtime diagnostics, and the Vite cache location.

## Root cause

The original evaluator intentionally set `overall_band` to `null` unless
`phoneme_correctness_available` was true. The live pipeline only returned
Whisper word-alignment/timing evidence, so this safeguard correctly withheld
the overall band, but History reduced the reason to the generic label
`Feedback only`. There was also no endpoint to re-run a stored recording in
place.

## Implemented fixes

- Added an explicit `score_unavailable_reason` to Speaking feedback and
  persisted session records.
- Added `POST /speaking/history/{session_id}/reanalyze`.
  It requires an owned, accessible saved recording, re-runs STT and coaching,
  updates the same `PracticeSession`, updates the existing completion event,
  retains the original completion timestamp and recording, and replaces only
  auto-detected grammar events. It does not create a duplicate history row.
- Added a Reanalyze action to the existing Speaking history UI and updated the
  result/history views to display the exact evidence gate.
- Preserved the three supported criterion estimates when available:
  Fluency and coherence, Lexical resource, and Grammatical range and accuracy.
  Pronunciation remains `null` until a validated acoustic scorer is available.
- Improved STT fallback errors. If cloud consent is present but Groq is
  unreachable and no local Whisper model is configured, the response now names
  both the Groq failure and the missing local fallback instead of incorrectly
  asking the learner to enable consent.
- Added read-only Wav2Vec2 runtime capability reporting. No research model
  archive is loaded or deserialized.
- Moved generated Vite cache output to the workspace root (`../.vite-cache`)
  because the managed `frontend` directory denied Vite's timestamped
  `deps_temp_*` writes with Windows `EPERM`. This does not affect built assets
  or application styling.

## Live runtime evidence

Backend health and readiness were verified:

- `/health`: `status=ok`
- `/ready`: `status=ready`, PostgreSQL ready, Ollama configured
- Ollama: server and `qwen3:4b` available; RAG reported 461 chunks
- At the first live audio run, `/speech/status` reported Groq API/model
  availability and the actual Speaking request returned
  `transcription_provider=groq_whisper` using
  `whisper-large-v3-turbo`. The saved response used
  `groq:openai/gpt-oss-20b` for LLM coaching, returned a persisted recording
  URL, and created session `141`.
- The live transcript was `I usually like to sleep.` with a measured duration
  of approximately 6.42 seconds. The response returned criterion estimates of
  4.0 for Fluency and coherence, Lexical resource, and Grammatical range and
  accuracy. Pronunciation was withheld because only word alignment/timing was
  available. This is a real provider response, not a fixture or fabricated
  score.
- A subsequent status check after the service restart reported Groq as
  temporarily unreachable. A live reanalysis attempt therefore returned the
  exact blocker: Groq Whisper was unavailable after consent and local fallback
  was unavailable because `WHISPER_MODEL_PATH` was not configured. The saved
  row was not changed by that failed attempt.

Capability checks:

- MFA executable: unavailable; `phoneme_alignment_available=false` and
  `phoneme_correctness_available=false`.
- Wav2Vec2: `torch` is installed, but `transformers`, `torchaudio`, and
  `soundfile` are unavailable. The pronunciation artifact is present but has
  `production_activation=false`. Live Wav2Vec2 inference is therefore not
  available.

## Verification

- Backend suite: **197 passed, 3 skipped, 19 warnings**.
  The three skips are opt-in local Whisper/MFA runtime tests whose required
  local assets are not configured.
- Targeted Speaking/reanalysis suite: **19 passed**.
- TypeScript: passed with `npx tsc --noEmit`.
- Vite production build: passed; 89 modules transformed.
- Playwright browser regression: **10 passed**.
- Existing visual evidence was captured by the browser suite under
  `docs/final/manual-testing/evidence/`, including the assessment-result,
  Dashboard, History, nullable Speaking result, and recording lifecycle
  screenshots. The nullable-result screenshot is explicitly a regression
  fixture; it is not presented as live speech evidence.

## Remaining blockers

The application does not currently have a production-validated phoneme
correctness scorer. MFA supplies boundaries only, and the available Wav2Vec2
artifact is research-only with no live feature-extraction runtime. Therefore a
complete overall Speaking band remains unavailable for current recordings,
even when Groq Whisper successfully transcribes them. This safeguard is
intentional and preserves the distinction between coaching estimates and an
official IELTS result.

Groq was live for the recorded assessment above but was unreachable during the
later reanalysis attempt. Reanalysis should be retried when the configured
Groq endpoint is reachable, or after a supported local Whisper model is
configured. No claim is made that the second live reanalysis succeeded.
