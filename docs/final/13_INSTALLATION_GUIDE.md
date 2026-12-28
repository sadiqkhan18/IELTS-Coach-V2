# Windows Installation and Startup Guide

## Requirements

Use Windows PowerShell, Python matching the project environment, Node.js/npm matching the lockfile, PostgreSQL 17 (or compatible PostgreSQL), and Git. Optional Ollama is required only for the currently demonstrated local AI Tutor provider. Optional speech resources and microphone hardware are not required for deterministic modules.

## Prepare configuration

From `D:\IELTS-COACH-V2`:

```powershell
Copy-Item backend\.env.example backend\.env
notepad backend\.env
```

Set a local `DATABASE_URL` for the existing `ielts_coach_v2` database, a long random `SECRET_KEY`, and the local frontend/API origins. Do not copy a real key into chat or Git. The current project refuses to start without `DATABASE_URL`.

## Database and dependencies

```powershell
Set-Location D:\IELTS-COACH-V2
python -m pip install -r backend\requirements.txt
python -m alembic -c alembic.ini upgrade head
python -m alembic -c alembic.ini current
```

Use an explicitly disposable test database for tests; never point destructive fixtures at the learner database.

## Start independently

```powershell
Set-Location D:\IELTS-COACH-V2
& .\scripts\start_backend.ps1
& .\scripts\start_frontend.ps1
```

The scripts use the project root, load the backend environment through the application, use ports 8001 and 5174, and refuse duplicate listeners. Verify:

```powershell
Invoke-RestMethod http://127.0.0.1:8001/health
Invoke-RestMethod http://127.0.0.1:8001/ready
Start-Process http://127.0.0.1:5174
```

## Optional AI and speech

Ollama should expose the configured `qwen3:4b`. Groq can be enabled only by entering `GROQ_API_KEY` locally in `backend/.env`; it is optional. Do not download speech/model weights without approval. Browser microphone permission and configured Whisper/Piper/MFA resources are local requirements for live speech features.

## Troubleshooting

- `DATABASE_URL is required`: create `backend/.env` from the example and set it locally.
- Port in use: inspect the listener; do not kill unrelated processes. The startup script reports the duplicate.
- `/ready` not ready: check PostgreSQL and the database URL, then restart only the V2 backend.
- Tutor unavailable: inspect `/ai/status`; Ollama may be stopped or the request may have timed out. Retry from the UI.
- Microphone unavailable: grant browser permission and configure optional speech resources; the UI must retain its honest unavailable state.

## Final manual verification

After startup, use `docs/final/manual-testing/02_PHYSICAL_HARDWARE_VERIFICATION.md` for the owner-confirmed microphone, recording, playback, and speech-to-text procedure. Do not mark those checks passed from a headless browser run alone.
