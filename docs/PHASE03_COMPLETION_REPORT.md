# Phase 03 — backend, database, and authentication integration

## Status

Complete for the approved Phase 03 scope, with one test-suite limitation documented below. The V2 backend is connected to an isolated database copy, authentication and protected dashboard access work, and authenticated visual verification passed.

## Database and migrations

- Source database: existing `ielts_coach` from the old project configuration, inspected locally without exposing credentials.
- Target database: `ielts_coach_v2`.
- Source database was accessed read-only for `pg_dump`; it was not changed.
- The target was absent before cloning, so it was created without overwrite or reset.
- `pg_dump`/`pg_restore` used PostgreSQL 17 custom format with `--no-owner --no-privileges`.
- Restored schema: 20 public tables.
- Restored users at clone time: 19.
- Alembic before/after revision: `0010_grammar_activity (head)`.
- `alembic upgrade head`: passed; no migration was missing.
- Temporary backup was removed after successful restore and verification.

## Services

- Backend: `http://127.0.0.1:8001`
- Frontend: `http://127.0.0.1:5174`
- `/health`: 200
- `/ready`: 200, PostgreSQL ready
- `/openapi.json`: 200
- `/docs`: 200
- Exactly one V2 Python process is listening on port 8001.

## Authentication and dashboard

Live V2 smoke checks passed with generated `example.invalid` test accounts:

- Registration: passed
- Wrong-password rejection: passed with 401
- Login/token creation: passed
- Protected profile access: passed
- Protected dashboard overview: passed with four skill cards
- Profile update and persistence after refetch: passed
- Logout behavior remains the existing frontend token-clear flow.

## Frontend and visual verification

- API default corrected from legacy port 8000 to V2 port 8001.
- Approved HTML remains unchanged with SHA-256 `31C06B748351AA5A9F3427116B6DA75BC3FBBB8C8ADBE91A082A8A52229FB496`.
- Existing approved 3D shell, themes, sidebar, navigation, and animations were preserved.
- Authenticated Playwright verification passed at 1920×1080, 1440×900, 1366×768, 1280×720, and 390×844.
- More navigation, Phoneme Practice navigation, theme interaction, horizontal overflow, and browser console checks passed.
- Authenticated smoke navigation covered 19 existing route families with zero failures.
- Screenshots are in `docs/phase03/visual-verification/`.

## Tests

- Frontend TypeScript: passed.
- Frontend Vite production build: passed.
- Live API/auth/dashboard checks: passed.
- Authenticated browser verification: passed.
- Backend suite without a test URL: collection blocked by the repository’s required `DATABASE_URL` guard.
- Disposable SQLite rerun: collected 167 tests and began passing, but stalled in a long-running test and was stopped; the temporary test database was removed. No production V2 data was used by that run.
- No models were loaded or modified.

## Startup commands

Set `DATABASE_URL` to the isolated V2 PostgreSQL URL and set a distinct `SECRET_KEY` in the process environment without committing either value, then run:

```powershell
Set-Location D:\IELTS-COACH-V2
& "C:\Program Files\Python310\python.exe" -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8001
```

Frontend:

```powershell
Set-Location D:\IELTS-COACH-V2\frontend
npm.cmd run dev -- --host 127.0.0.1 --port 5174
```

## Remaining limitations

The V2 database now intentionally contains the copied authorized learner records requested for this phase, plus generated integration-test accounts. Backend tests need a documented test-database fixture/URL to complete without the collection guard. No Phase 04 work was started.
