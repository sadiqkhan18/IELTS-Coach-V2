# Phase 01 completion report

## Completed

- Created an isolated V2 source foundation under `D:\IELTS-COACH-V2`.
- Preserved approved design HTML unchanged; expected size and SHA-256 match.
- Transferred backend app, routers, schemas, models, services, AI/speech/ML interfaces, Alembic migrations, requirements and tests.
- Transferred frontend source, active route tree, API services, types, PDF.js integration, package lock and configuration, without generated dependencies.
- Prepared V2 ports, environment templates, storage placeholders, Git ignore rules and operating guidance.
- Verified all three model archive hashes and inspected evaluation metadata without loading artifacts.
- Backend focused checks: 8 passed. Backend regression suite: 160 passed, 3 skipped, 1 blocked test because its omitted 3.3 MB calibration CSV is not part of the V2 foundation transfer.
- Frontend `tsc --noEmit` passed. Vite bundling reached module transformation but was blocked by Windows `EPERM` while cleaning pre-existing generated output/temp paths.

## Not claimed

No database was created, no learner data was migrated, no heavy model was activated, and no final redesigned pages were implemented. A live health check and full tests require a separately configured V2 PostgreSQL environment and compatible local dependencies.

## Commands

Backend: `python -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8001`

Frontend: `cd frontend; npm run dev -- --host 127.0.0.1`

Backend tests: `python -m pytest backend/tests`

Frontend build: `cd frontend; npm run build`

## Phase 02 readiness

The approved HTML, frontend stack, active API contracts and reusable backend are staged for converting the shell/navigation/dashboard into React and TypeScript. Research and uncertainty gates remain intact.
