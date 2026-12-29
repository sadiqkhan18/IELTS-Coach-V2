# Final Pronunciation, ML and System Acceptance Report

Date: 2026-12-29
Project: IELTS-Coach V2 — AI Powered IELTS Preparation System
Owner: Sadiq Ullah, Roll Number 34
Status: **CONDITIONAL ACCEPTANCE**

## 1. Executive summary

The current React/FastAPI/PostgreSQL application is stable under its verified local scope. The approved visual reference `ielts-coach-3d (3).html` was verified with SHA-256 `0747CF11713B3DA24CCF8F5CC69A54C8AAF971AF87C505945409B27EDBFDC741`; the React design, animations, routes, database records, Groq/Ollama integration and existing research safeguards were preserved.

All three supplied Colab artifacts were hash-verified, loaded lazily and executed through authenticated website controls. The controls now return a non-sensitive execution ID, the manifest artifact digest, latency, and explicit research/evidence status. No model is activated for official IELTS scoring.

Conditional status is required because this Windows environment has no MFA executable/assets, no compatible Wav2Vec2 extraction stack, no authorized real speech evaluation set, and no owner-confirmed physical microphone/speaker run. These are evidence and environment blockers, not hidden or bypassed by fabricated scores.

## 2. Architecture and design integrity

- React 19, TypeScript, Vite, Tailwind and native Fetch remain the active frontend stack.
- FastAPI, Pydantic, SQLAlchemy, Alembic and PostgreSQL remain the backend stack.
- The V2 backend runs on `http://127.0.0.1:8001`; Vite runs on `http://127.0.0.1:5174`.
- The 23-book shared catalogue, page-aware RAG, 461 indexed chunks and 185 book-linked exercises remain in place.
- No static HTML replacement, generic dashboard, model retraining or database reset was performed.
- The Vite development server started successfully with `frontend/node_modules/.vite-temp`; the reported Windows EPERM cache failure did not reproduce. A separate first Playwright launch was blocked by Windows `spawn EPERM`, then the approved elevated browser run completed successfully.

## 3. Artifact audit

The original ZIP archives were found under `D:\IELTS-COACH-V2-MODELS`, opened and enumerated without modification. Extracted model hashes match their manifests:

| Model | Version | Extracted artifact SHA-256 | Archive SHA-256 |
| --- | --- | --- | --- |
| Early Warning | `early_warning_colab_v2` | `f5eefd0b776a5bf0365b643cffe429407d695a859326de11cf7a2d63166e2717` | `3800365addd93e7c7c36df45deba5ddf4055959b0115ceec892b0449f4b4db3b` |
| Pronunciation | `pronunciation_colab_v2` | `19c7abfdbc5dc258c1763f01f32cb5da2f940a33ca2d5e214a13f0d8bd01a695` | `3eaa20475ddb5e8e3a8c2ab0c3dd84f068a2fb5908808eeb936447b05f6b0e04` |
| Writing | `writing_colab_v2` | `820b31d8605b1901981e48031bc744a426813f8541cb7b2f857664917688c3c3` | `55da750c0a450b3a3064b9b568cb42e063e1362e618c4e7e804d63e9e0d91fce` |

All manifests specify `research_only: true` and `production_activation: false`. The current runtime is Python 3.10 with scikit-learn 1.7.2; the artifacts were produced with scikit-learn 1.6.1. They load and infer successfully, but emit genuine `InconsistentVersionWarning` warnings. The artifacts were not rewritten or retrained.

## 4. Speech and pronunciation pipeline

The implemented path is:

```text
MediaRecorder/upload
  -> bounded audio intake
  -> consent/quota check
  -> Groq Whisper when consented and reachable
     or configured local faster-whisper fallback
  -> transcript and word timings
  -> reference/transcript alignment
  -> optional MFA known-text boundaries
  -> evidence-limited feedback and persistence
```

Whisper supplies transcription and timings; it is not a pronunciation detector. MFA supplies word/phoneme boundaries; it does not prove correctness. The Read-Aloud path highlights matched, missing, substituted, extra, repeated and out-of-order words and persists those categories. It preserves `NOT_ENOUGH_EVIDENCE` for phoneme correctness.

The intended research acoustic contract is `facebook/wav2vec2-base-960h`, pinned revision `22aad52d435eb6dbaf354bdad9b0da84ce7d6156`, layer 6, 16 kHz input, 768 dimensions and mean pooling inside phone boundaries. The current browser path does not generate that contract.

Observed host capability:

| Capability | Observation | Result |
| --- | --- | --- |
| Python | 3.10.0 | Available |
| FFmpeg | `D:\ffmpeg\bin\ffmpeg.exe` | Available |
| faster-whisper package | Installed | No local model path configured |
| Groq Whisper | Configured as `whisper-large-v3-turbo` with key present | Status probe could not verify reachability; no unauthorized audio call claimed |
| MFA | Executable not on PATH; only model names configured | Blocked |
| `transformers` | Not installed | Blocked |
| `torchaudio` | Not installed | Blocked |
| `soundfile` | Not installed | Blocked |
| Physical microphone/speaker | Not observed in headless testing | Owner confirmation required |

No real speech recording, human pronunciation labels, synthetic speech, transcript confidence proxy or forced-alignment duration was used to claim an acoustic pronunciation score.

## 5. Actual pronunciation model inference

The supplied Random Forest pronunciation estimator was executed with an authorized 768-value feature vector through `/pronunciation` → **ML Pronunciation Research** and the protected endpoint `POST /ml/research/pronunciation/infer`.

- Native prediction: `1.869107 / 2`
- Evidence status: `NOT_ENOUGH_EVIDENCE`
- Latency: `53.148 ms` in the authenticated live API run
- Execution ID: `phase06-7a5fbb995c9e4dad94fe64c8fede0c95`
- Artifact digest: `19c7abfdbc5dc258c1763f01f32cb5da2f940a33ca2d5e214a13f0d8bd01a695`
- Personal weakest-phoneme ranking and calibrated intervals: disabled

This verifies feature-vector model execution only. It does not verify microphone-to-Wav2Vec2 extraction, MFA alignment, human pronunciation detection or an IELTS Speaking band.

## 6. Writing and Early Warning model integration

The Writing Task 2 control executed the original TF-IDF + Ridge artifact on a 250+ word essay:

- Research estimate: `3.0`
- Uncertainty: `NOT_VALIDATED`
- Latency: `26.351 ms`
- Execution ID: `phase06-8b5464e6c49540a7adc5242548f360ac`
- Artifact digest: `820b31d8605b1901981e48031bc744a426813f8541cb7b2f857664917688c3c3`

The OULAD Early Warning control executed the exact 13-feature contract with all values `0.5`:

- Prediction: `1` (the supplied model’s Fail/Withdrawn class)
- Probability: `0.651639`
- Threshold: `0.45`
- Latency: `44.612 ms`
- Execution ID: `phase06-ebb8aac91c6c480289c8998cf81ccbb7`
- Artifact digest: `f5eefd0b776a5bf0365b643cffe429407d695a859326de11cf7a2d63166e2717`

The OULAD vector is not mapped from the logged-in IELTS learner. The live learner Study Plan continues to use its separate owned-activity, fixed-cutoff rule-based support report.

## 7. Model evaluation and activation decision

- Early Warning holdout: accuracy `0.6145`, F1 `0.5465`, ROC-AUC `0.6583`, false-positive rate `0.3551`; OULAD outcomes are not IELTS outcomes.
- Pronunciation holdout: MAE `0.1886`, RMSE `0.3335`, R² `0.0796`; calibration width eligibility is zero and personal ranking is not reliable.
- Writing holdout: MAE `1.1030`, RMSE `1.3261`, R² `0.2097`, QWK `0.4015`; uncertainty intervals are too wide for personalized display and examiner provenance is unverified.

All three models are in the state: artifact available, hash verified, loaded, inference executed, website integrated; real-audio inference is not verified for pronunciation; scientific production activation is not approved.

## 8. RAG and provider verification

The current shared RAG index contains 23 documents and 461 chunks, with 185 authenticated book-linked exercises. Existing live skill checks returned cited sources for Reading, Listening, Speaking, Writing and Tutor contexts. Private-library ownership and source metadata remain enforced.

Groq settings remain `openai/gpt-oss-20b` and `whisper-large-v3-turbo`. The current Tutor acceptance run made two actual authenticated conversation requests: one reported truthful `provider_unavailable` and the next used `ollama:qwen3:4b`, returning a bounded response in `35.31s`. Conversation continuity and provider metadata were preserved. No Groq availability claim is made when the status probe is unavailable.

## 9. Four-skill results and persistence

The existing live assessment evidence remains preserved in `docs/final/band-score-verification/` and the book-based integration report. It includes Reading, Listening, Writing and Speaking submissions, persisted sessions, Dashboard synchronization, History records, refresh/login persistence and reopened result comparisons. The current book-based live run recorded Reading `8.5`, Listening `8.0`, Writing `5.5` coaching estimate, and Speaking feedback-only without acoustic pronunciation scoring. A separate complete-band smoke run also preserved full-test conversion evidence; those sessions are not mixed or overwritten.

Speaking and Read-Aloud preserve recordings/results when evidence is incomplete. No unavailable pronunciation criterion is converted into an invented overall Speaking band. Research predictions do not update Dashboard skill cards.

## 10. Acceptance testing

| Area | Result | Evidence |
| --- | --- | --- |
| Health and PostgreSQL readiness | PASS | `/health`, `/ready` |
| Authentication and ownership | PASS | `manual-testing/evidence/auth-acceptance-summary.json` |
| Three website ML controls | PASS | `ml-website-verification/website-verification-summary.json` |
| Backend regression | PASS | 190 passed, 3 skipped, 19 warnings |
| TypeScript and Vite | PASS | `npm run build` |
| Full Playwright | PASS | 6 passed |
| Responsive/browser capture | PASS | 21 screenshots, zero console/page errors, no overflow |
| AI Tutor bounded behavior | PASS/CONDITIONAL | Ollama response observed; Groq status unavailable |
| Real microphone and physical playback | BLOCKED | Owner must perform manual checklist |
| MFA forced alignment | BLOCKED | MFA executable and assets unavailable |
| Live Wav2Vec2 pronunciation extraction | BLOCKED | Compatible runtime absent |
| Human-labelled pronunciation evaluation | BLOCKED | No authorized evaluation set supplied |

The three skipped tests are legitimate: opt-in real MFA audio is absent, Phase 05 local writing artifacts are unavailable, and the real SpeechOcean762 audio/model fixture is unavailable. Tests were not removed or weakened.

## 11. Screenshots and design evidence

- Approved reference hash verification: `ielts-coach-3d (3).html`.
- Assessment Result, Dashboard, History and post-login result evidence: `docs/final/band-score-verification/`.
- Current authenticated route capture: `docs/final/screenshots/01-login.png` through `21-mobile-dashboard.png` and `acceptance-summary.json`.
- ML control capture: `docs/final/ml-website-verification/`.
- Read-Aloud and Speaking lifecycle evidence: `docs/final/manual-testing/evidence/`.

The current capture reports zero console/page errors and no horizontal overflow. No independent design changes were introduced.

## 12. Security, privacy and release

Protected ML endpoints require authentication. Model inputs are not stored in diagnostic logs. Passwords, tokens, provider keys, PostgreSQL credentials, private recordings, private essays and raw datasets remain excluded from the release. The PostgreSQL database was preserved; no reset or destructive migration was performed.

The sanitized release must be rebuilt and checked after this report update. Runtime model binaries remain outside the release with their documented hashes and installation location.

## 13. Required next actions

1. Owner grants microphone permission and voluntarily enables cloud audio consent if desired.
2. Owner submits one real Speaking recording and one Read-Aloud recording, then checks playback, transcript and retry behavior.
3. Install the authorized MFA 3.3.10 environment, `english_us_arpa` dictionary/acoustic model, and the exact pinned Wav2Vec2 feature stack, subject to approval.
4. Provide a permission-cleared, speaker-separated pronunciation evaluation set with independent labels.
5. Re-run the blocked tests and keep pronunciation scoring gated until calibration supports it.

No claim of full pronunciation accuracy or 100% system completion is made.
