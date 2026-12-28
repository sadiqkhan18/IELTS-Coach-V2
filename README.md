# IELTS-Coach V2

Phase 01 foundation for Sadiq Ullah (Roll 34). This workspace preserves the existing IELTS-Coach backend contracts and installed frontend stack while isolating V2 configuration and future UI work.

Phase 01 intentionally does not convert the approved HTML into React pages. The permanent visual reference is [`ielts-coach-3d (1).html`](./ielts-coach-3d%20(1).html).

## Run locally

1. Create a separate PostgreSQL database named `ielts_coach_v2`.
2. Copy `backend/.env.example` to `backend/.env` and set a local database URL and secret. Do not reuse the old project's `.env`.
3. From `D:\IELTS-COACH-V2`, start the API with `python -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8001`.
4. In `frontend`, set `VITE_API_BASE_URL=http://127.0.0.1:8001`, then run `npm run dev` (Vite is configured for `127.0.0.1:5174`).

The backend deliberately refuses to start without `DATABASE_URL`; no V2 migration or learner-data import was run in Phase 01.

## Verification

Backend tests run from the project root with `python -m pytest backend/tests`. Frontend checks run with `npm run build` from `frontend` when dependencies are installed. See `docs/PHASE01_COMPLETION_REPORT.md` for actual results and limitations.

## Final manual acceptance

Fresh automated acceptance evidence and the owner-confirmed hardware procedure are documented in [`docs/final/manual-testing/`](./docs/final/manual-testing/). The current automated result is conditional: physical microphone, audible playback, live speech-to-text, and a complete voice examiner cycle require owner confirmation. Run the services with `scripts/start_backend.ps1` and `scripts/start_frontend.ps1`, then follow `02_PHYSICAL_HARDWARE_VERIFICATION.md` before treating the system as unconditionally accepted.

## Final manual acceptance

Fresh automated acceptance evidence and the owner-confirmed hardware procedure are documented in [`docs/final/manual-testing/`](./docs/final/manual-testing/). The current automated result is conditional: physical microphone, audible playback, live speech-to-text, and a complete voice examiner cycle require owner confirmation. Run the services with `scripts/start_backend.ps1` and `scripts/start_frontend.ps1`, then follow `02_PHYSICAL_HARDWARE_VERIFICATION.md` before treating the system as unconditionally accepted.
