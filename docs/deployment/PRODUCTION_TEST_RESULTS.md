# Production test results

Status: **NOT RUN - cloud credentials and live URLs are not available in this workspace.**

This file is intentionally not populated with fabricated PASS results. Fill each row only after testing the actual deployed URLs with authorized disposable test data.

## Local pre-deployment verification

These checks passed against an isolated SQLite test database and local development server. They do not prove Render/Neon behavior:

| Check | Result | Evidence |
| --- | --- | --- |
| Backend tests excluding environment-specific configuration split | PASS | `194 passed, 3 skipped` |
| Production configuration safeguards | PASS | `3 passed` with `DATABASE_URL` unset |
| Reviewed model artifact verification | PASS | `python src/verify_models.py` |
| Frontend TypeScript/Vite production build | PASS | `npm run build --prefix frontend` |
| Playwright browser regression | PASS | `10 passed` |
| Release safety scan | PASS | `814 tracked paths` before deployment files were added |

| Test | Result | Evidence/URL | Notes |
| --- | --- | --- | --- |
| Render API `/health` | BLOCKED | | Requires live Render API URL |
| Render API `/ready` + Neon | BLOCKED | | Requires Neon URL and migration |
| Frontend home/sign-in/sign-up | BLOCKED | | Requires live static URL |
| Registration/login/dashboard | BLOCKED | | Use disposable test account |
| Reading/listening/writing/speaking routes | BLOCKED | | |
| AI Tutor via Groq | BLOCKED | | Requires Render Groq secret and consent |
| Groq Whisper transcription | BLOCKED | | Requires authorized test audio and quota |
| Digital Library/PDF reader | BLOCKED_BY_FREE_TIER | | Local adapter is ephemeral until object storage is integrated |
| RAG citations | BLOCKED_BY_FREE_TIER | | Chroma index is local-disk based |
| Early-warning model | BLOCKED | | Run `python src/verify_models.py` in the deployed runtime or an approved endpoint |
| Writing model | BLOCKED | | Same as above; research-only estimate |
| Pronunciation model | BLOCKED | | Feature-vector inference only; no live Wav2Vec2 claim |
| MFA/live Wav2Vec2 | SKIPPED | | Resources are not configured |
| Light/dark/mobile/frontend routes | BLOCKED | | Capture genuine browser evidence |
| GitHub -> CI -> Render automatic deploy | BLOCKED | | Requires owner-authenticated Render connection |
