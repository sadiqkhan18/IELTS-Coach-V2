# Phase 07.1 blocker resolution report

## Overall status

**Resolved for the configured local Ollama path, with Groq and physical speech verification still user/environment dependent.** Phase 07.1 did not redesign the frontend or start Phase 08.

## AI provider configuration

The supported settings are defined in `backend/app/config.py`:

- `GROQ_ENABLED`
- `GROQ_API_KEY`
- `GROQ_LLM_MODEL`
- `GROQ_BASE_URL`
- `GROQ_REQUEST_TIMEOUT_SECONDS`
- `OLLAMA_BASE_URL`
- `OLLAMA_MODEL`
- `OLLAMA_THINK`
- `OLLAMA_NUM_PREDICT`
- `AI_REQUEST_TIMEOUT_SECONDS`

The current local configuration uses Ollama with `qwen3:4b`, `OLLAMA_THINK=false`, `OLLAMA_NUM_PREDICT=512`, and `AI_REQUEST_TIMEOUT_SECONDS=35`. Groq is intentionally disabled because no local Groq key is configured. No key was printed, copied, or committed.

If Groq is authorized later, enter the key manually in the Git-ignored `backend/.env` file:

```text
GROQ_ENABLED=true
GROQ_API_KEY=enter-the-key-locally-here
GROQ_LLM_MODEL=openai/gpt-oss-20b
GROQ_BASE_URL=https://api.groq.com/openai/v1
GROQ_REQUEST_TIMEOUT_SECONDS=45
```

Restart the backend after editing the file. The key must not be pasted into chat or committed.

## Ollama diagnostic and real Tutor verification

The local status endpoint reported:

- Ollama server available: true
- Configured model available: true (`qwen3:4b`)
- Ollama version: `0.40.25`
- Groq enabled/configured: false
- RAG service available with zero indexed chunks

A bounded direct Ollama JSON diagnostic initially took 20.91 seconds. The Qwen3 request contract was then made explicit: thinking disabled and `num_predict` capped at 512. The same style of diagnostic returned valid JSON in 12.75 seconds.

An authenticated live Tutor request asking an IELTS grammar question returned actual provider-generated content in 20.96 seconds:

- provider: `ollama:qwen3:4b`
- non-empty response: yes
- uncertainty metadata: present
- fabricated fallback: no

The floating Tutor greeting, conversation creation, send, close, and visible response path are covered by the Playwright suite. A longer four-message provider batch was stopped after the first successful provider verification to avoid creating an unbounded diagnostic chain. The provider error state remains truthful and retryable.

## Calibration artifact

The exact missing artifact was found in the read-only previous project:

`D:\IELTS PROJECT\storage\models\phoneme_calibration_research_v1\holdout_interval_predictions.csv`

Its SHA-256 is `96a38b4776adc3b2528e05dae10313e3c7e5117ca1f439acc3765ae235c7053c` and its size is 3,290,175 bytes. The paired `calibration_residuals.csv` was also restored because the blocked regression test requires both files.

Compatibility checks passed:

- V2 and previous-project calibration configuration hashes match.
- Holdout rows: 27,832 across 125 speakers.
- Calibration residual rows: 5,316 across 25 speakers.
- Holdout and calibration speaker sets are disjoint.
- `production_activation` remains `false`.
- Existing uncertainty thresholds and weak-validation policy were not changed.

`backend/tests/test_phase04_pronunciation_uncertainty.py`: **9 passed**. The restored CSVs remain ignored local research artifacts and were not staged or committed. The previous project was not modified.

## Playwright E2E coverage

The previous empty `frontend/e2e` directory condition was resolved by adding `frontend/e2e/phase07_1.spec.ts` and updating the config to reuse the canonical V2 frontend at port 5174 without starting a duplicate Vite process.

`npm run test:e2e`: **3 passed**.

Coverage includes:

- Registration and isolated test accounts.
- Dashboard and fixed sidebar.
- Six permanent navigation links and six More-menu links.
- Floating Tutor interaction using the deterministic greeting path.
- Reading submission through the live API.
- Grammar submission through the live API.
- Vocabulary quiz seeding and grading.
- Phoneme lesson and quiz submission.
- Authenticated Digital Library opening, PDF search, and bookmark persistence.
- Mobile dashboard overflow check at 390x844.

The Tutor E2E assertion is explicitly a lightweight greeting/UI-path check; the actual provider-generated response is separately recorded above and is not confused with a mock.

## Speech verification

The existing speaking and speech regression tests remain passing where resources are available. The current `backend/.env` does not configure `WHISPER_MODEL_PATH` or `PIPER_MODEL_PATH`, and no new speech model was downloaded. Physical microphone permission, browser recording, STT transcription, and playback therefore remain manual environment checks rather than claimed automated successes.

Manual verification:

1. Start the backend and frontend using `scripts/start_backend.ps1` and `scripts/start_frontend.ps1`.
2. Open `http://127.0.0.1:5174/speaking` in Chrome at 100% zoom.
3. Select a Part 1 topic, choose `Start recording`, grant microphone permission, speak for at least 10 seconds, and choose `Stop`.
4. Confirm the recording player appears, then choose `Analyze My Speaking` and verify the transcript, coaching estimate, grammar/fluency evidence, and limitation text.
5. Confirm `Play recording` works from the saved history entry. If a speech model is unavailable, the page must show its existing unavailable state rather than inventing a transcript.

## Regression results

- Full backend suite: **174 passed, 3 skipped, 19 warnings**.
- Phase 06 actual model inference and research safeguards remained passing within the full suite.
- TypeScript validation and Vite production build: **passed**.
- Playwright E2E: **3 passed**.
- Backend health: `ok` on port 8001.
- Backend readiness: `ready`, PostgreSQL, Ollama configured.
- Frontend: port 5174.

## Design and isolation protection

The approved HTML SHA-256 remains:

`31C06B748351AA5A9F3427116B6DA75BC3FBBB8C8ADBE91A082A8A52229FB496`

No dashboard, sidebar, theme, animation, typography, compact library layout, or Tutor appearance redesign was introduced. The old project remained read-only. Secrets, private recordings, learner databases, raw datasets, model archives, node_modules, and local calibration CSVs were not committed.

## Remaining limitations

1. Groq cannot be live-verified until the user enters an authorized key locally in `backend/.env`.
2. Physical microphone, STT, and speech playback verification requires the user's local audio hardware and configured speech resources.
3. The local Ollama provider was verified with one real IELTS Tutor response. A longer multi-turn provider diagnostic was intentionally not run to avoid an unnecessarily long chain; conversation persistence and retry contracts remain covered by backend and browser tests.

Phase 08 was not started.
