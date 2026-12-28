# Groq Provider Verification

Date: 2026-12-28
Scope: authorized reuse of the existing Groq integration from `D:\IELTS PROJECT` in V2

## Configuration and security

The old project was inspected read-only. Its existing configuration identified:

- LLM: `openai/gpt-oss-20b`
- Whisper: `whisper-large-v3-turbo`
- API base: `https://api.groq.com/openai/v1`
- Request timeout: 45 seconds

The authorized `GROQ_API_KEY` was copied programmatically into
`D:\IELTS-COACH-V2\backend\.env`. The key was never printed, logged, placed in
source code, or included in a patch. The V2 file is Git-ignored and untracked:

- `git check-ignore -v backend/.env`: passed
- `git ls-files backend/.env`: no match
- Key presence was checked by boolean and length only; the value was not output.

Existing PostgreSQL, storage, CORS, authentication, Ollama, and research-model
settings were preserved. No database was created, reset, or copied during this
integration.

## Consent and provider behavior

Groq is the primary cloud provider only when the learner has enabled the
existing `cloud_ai_consent` preference. Without consent, Tutor, assessment, and
speech remain local or deterministic. This prevents prompts, essays, transcripts,
or audio from being transferred silently. Existing daily request/audio quotas
remain active.

The shared provider boundary now makes one primary request. If a consented Groq
request fails, it makes one local Ollama `qwen3:4b` fallback request, records the
actual fallback provider, and does not retry Groq. A non-consented Ollama request
does not invoke the fallback path.

## Live verification

All checks below were bounded and printed metadata only; no API key or learner
response text was printed.

| Check | Result |
|---|---|
| Groq `/models` authentication | PASS; API available, 11 models returned, 865 ms |
| Configured LLM availability | PASS; `openai/gpt-oss-20b` listed |
| Configured Whisper availability | PASS; `whisper-large-v3-turbo` listed |
| Tutor multi-turn conversation | PASS; 8 consecutive turns, all returned Groq answers |
| Tutor source | `groq:openai/gpt-oss-20b` on all 8 turns |
| Tutor latency | 640–969 ms; average 799 ms |
| Grammar correction | PASS; one validated correction, natural alternative and Roman Urdu fields present |
| Speaking feedback | PASS; Groq source, four criteria, coaching band response returned |
| Writing feedback | PASS; Groq source, four criteria, `coaching estimate` label preserved |
| Ollama comparison | PASS; one actual `qwen3:4b` response in 6,599 ms |
| Rate-limit handling | PASS; existing 429/Retry-After regression plus one-request fallback test |

The eight Tutor prompts, one grammar prompt, one Speaking evaluation, and one
Writing evaluation resulted in 11 bounded Groq completion requests. No retry
loop was used.

## Audio and limitations

No explicitly authorized audio fixture or private recording was present in the
workspace, and `WHISPER_MODEL_PATH` remains unset. Therefore no audio was
uploaded to Groq and no live Whisper transcript is claimed here. The existing
Speaking path still requires the learner's explicit cloud consent before using
Groq Whisper and falls back to local Faster-Whisper when configured. If neither
provider is configured, it preserves the recording and reports an honest retry
state rather than fabricating a transcript, pronunciation result, or score.

## Changed files

- `backend/app/ai/model_router.py` — one-shot Groq-to-Ollama JSON fallback.
- `backend/app/services/tutor_service.py` — actual fallback provenance and uncertainty.
- `backend/app/services/evaluator_service.py` — fallback-aware Speaking evaluation source.
- `backend/app/services/writing_examiner_service.py` — fallback-aware Writing examiner source.
- `backend/app/services/speaking_detail_service.py` — fallback-aware sample/follow-up generation.
- `backend/app/routers/speaking.py`, `backend/app/schemas/speaking.py`, and
  `frontend/src/types/api.ts` — accurate Groq/local Speaking provenance.
- `backend/tests/test_groq_service.py` — no-duplicate-request fallback regression.
- `backend/.env` — local Git-ignored configuration only; not committed.

No frontend source, approved HTML, design token, route layout, research artifact,
or research activation gate was changed. The approved HTML SHA-256 remains
`31C06B748351AA5A9F3427116B6DA75BC3FBBB8C8ADBE91A082A8A52229FB496`.

## Regression status

- Backend Python compilation: passed.
- Groq-focused assertions: 3 passed before the known Windows pytest shutdown hang.
- Full-suite historical baseline remains 174 passed, 3 skipped; this targeted
  run is not presented as a new clean full-suite exit because the runner again
  stalled during shutdown.
- TypeScript and Vite checks remain unchanged from the accepted Phase 08
  baseline; they should be rerun before release packaging.
