# Read-Aloud Alignment and Pronunciation Evidence Report

Date: 2026-12-29
Status: word-alignment feedback implemented; phoneme-level pronunciation detection remains `NOT_ENOUGH_EVIDENCE`.

## Scope and design boundary

The approved visual reference remains `ielts-coach-3d (3).html`, SHA-256 `0747CF11713B3DA24CCF8F5CC69A54C8AAF971AF87C505945409B27EDBFDC741`. This change keeps the existing Reading Read-Aloud workspace, controls, shell tokens, animation behavior, recording lifecycle, API routes, authentication, PostgreSQL/SQLAlchemy persistence, Groq STT integration, and Ollama/local fallback unchanged. Only the existing feedback region gained evidence-specific word states and a saved-result panel.

The implementation does not convert ASR disagreement into a pronunciation error. A matching transcript token is not proof of correct pronunciation, and a substituted transcript token is not proof of mispronunciation.

## Current pipeline

1. `AdvancedReadAloudCoachPage` records with `MediaRecorder` or accepts an audio upload.
2. `POST /reading/passages/{passage_id}/read-aloud` stores a temporary upload, applies cloud consent/quota checks, and calls the existing `stt_service` (Groq Whisper when enabled and consented, otherwise the configured local fallback).
3. `analyze_speaking` aligns reference and transcript tokens and calculates transcript/timing measures only: alignment percentage, pace, pauses, active speech and pause duration.
4. The session is saved in the existing `practice_sessions.feedback` JSON column. The saved payload contains the passage, transcript, stable word records, timing metrics, provider, and limitation status. No migration or existing-record rewrite is required.
5. Optional MFA remains an asynchronous, process-local job. If it completes, its word boundaries fill missing timing intervals in the current response only. MFA boundaries are timing evidence and do not change `NOT_ENOUGH_EVIDENCE`.
6. History already links to `/practice/results/{session_id}`. That result view now reconstructs the saved original passage and interactive word evidence from the persisted JSON payload.

## Alignment behavior

The deterministic aligner now provides:

- stable `reference-{index}` and `actual-{index}` IDs;
- exact matches and a conservative list of common British/American orthographic variants (for example `colour`/`color` and `centre`/`center`), marked `match_kind=accepted_variant`;
- missing reference words (`skipped`/omitted);
- transcript substitutions (`substituted`/mismatches);
- extra transcript tokens (`unexpected`/extra) and repeated tokens (`repeated`);
- equal-token reorder blocks marked `out_of_order` rather than being hidden as an unrelated omission plus extra token;
- real character offsets and word timings when supplied by STT or MFA;
- `pronunciation_status=NOT_ENOUGH_EVIDENCE`, `pronunciation_confidence=null`, and no invented phonemes on every aligned word.

The original passage is interactive: green is transcript-matched, red is substituted/out-of-order or extra, orange is omitted/unattempted, yellow is uncertain due to incomplete evidence, and blue is repeated. Extra transcript tokens remain visible in the transcript feedback list because they have no original-passage offset. Selecting a word shows expected text, recognized text, alignment category, evidence status, timing when available, a synthetic reference playback action, the learner segment action when timed, and a retry action. Retry still reports token comparison only.

The controlled UI regression capture is [read-aloud-alignment-ui-fixture.png](manual-testing/evidence/read-aloud-alignment-ui-fixture.png). It is a deterministic rendering fixture for categories and selected-word details, not a real learner recording or pronunciation result.

## Acoustic/model audit

The current environment was checked without activating research archives:

| Resource | Result | Consequence |
|---|---|---|
| Groq Whisper | Configured in `backend/.env`; consent/quota path preserved | Transcription can be live where account/API access and consent are available |
| Local Whisper | Python dependency exists, but no active local model path is configured | No local audio result was claimed |
| MFA executable | Not available on PATH | No live MFA boundary run was claimed |
| MFA dictionary/acoustic model | Names are configured, but executable/resources are not verified | MFA remains optional and truthful |
| Wav2Vec2 runtime | `transformers`, `torchaudio`, `soundfile` and compatible extraction chain are unavailable in this runtime | No audio-to-768-feature inference was attempted |
| SpeechOcean762 model | Existing Phase 06 artifact is research-only and guarded by the calibration policy | It remains `NOT_ENOUGH_EVIDENCE`; no learner pronunciation score is exposed |

MFA, the research SpeechOcean762 model and any model archive were not modified, activated or used to fabricate an answer. No personal recording was used for this implementation task.

## Verification

Automated checks completed:

- focused speech/alignment/reading tests: 24 passed;
- new alignment regression tests: variants, reorder, stable IDs and pronunciation safeguard: 13 passed;
- complete backend suite: **186 passed, 3 skipped**;
- TypeScript check and Vite production build: passed;
- Playwright: **5 passed, 1 failed**. The new controlled Read-Aloud UI fixture and both speaking regression tests passed. The failure is the existing Digital Library expectation for `Choose a source and open the page.`. No Read-Aloud real-audio pass is inferred from this run.

The browser run was able to exercise controlled UI and lifecycle regressions, but it did not provide owner-authorized real speech. Generated test recordings were removed after the run and are not part of the source or release.

## Real-audio acceptance still required

Full pronunciation detection is deliberately **not declared complete**. An authorized owner must still test, with known recordings and a configured acoustic resource:

1. a correct reading;
2. a confirmed mispronunciation;
3. a skipped word;
4. a substituted word;
5. a repeated word;
6. British/American spelling variants;
7. silence/no speech;
8. a recording with sufficient evidence for timing and, separately, a recording where evidence is insufficient.

For each case, verify the transcript, original-passage colors, selected-word panel, timing/audio actions, saved History record, refresh/login reopen, and that no ASR mismatch is labeled as a pronunciation error. Record actual observations in `docs/final/manual-testing/02_PHYSICAL_HARDWARE_VERIFICATION.md`; do not replace pending observations with a fabricated score.

## Remaining blockers

- A compatible live acoustic extraction environment and validated calibration are still required for phoneme correctness claims.
- MFA dictionary/acoustic model installation and executable discovery are still environment-dependent.
- The former Digital Library assertion was corrected in the current suite; the complete Playwright run now passes 6/6.
- No authorized real-audio test evidence is available in this task, so the product remains a truthful word-alignment coach rather than a verified pronunciation detector.

## Current final audit addendum — 2026-12-29

The approved `ielts-coach-3d (3).html` hash is verified. The current full backend suite is 190 passed/3 skipped, TypeScript/Vite passes, and the full Playwright suite is 6/6. The word-level alignment implementation remains active and persisted; MFA and compatible Wav2Vec2 extraction remain blocked by the host environment, so `NOT_ENOUGH_EVIDENCE` is preserved.
