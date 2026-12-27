# Project progress

## Phase 01 — complete foundation

- Approved HTML copied unchanged and SHA-256 verified.
- Backend application, routers, schemas, models, services, speech/AI/ML interfaces, Alembic migrations, and relevant tests transferred selectively.
- Frontend source, active `App.tsx` route tree, API services, types, PDF.js integration, package definitions, and build configuration transferred without `node_modules` or build output.
- V2 ports prepared: backend `127.0.0.1:8001`, frontend `127.0.0.1:5174`.
- Separate PostgreSQL database configuration prepared as `ielts_coach_v2`; no database was created or migrated.
- Model ZIPs fingerprinted and manifests inspected without deserializing artifacts.

## Frontend redesign reconciliation — verified

The V2 source already contains the completed redesign slices through Phase 11.
The active route tree connects the shared shell to the dashboard, Writing,
Reading, Speaking, Listening, AI Personal Tutor, supporting learning pages,
mock hub, history/analytics, vocabulary, library, and research routes. Writing
is served by `WritingWorkspaceRedesignPage` and preserves separate local drafts,
revision-safe annotation requests, explicit correction application, task
minimums, mock navigation, submit/result handling, and evidence labels.

Frontend dependencies were installed from the lockfile without scripts. The
following checks passed sequentially on 2026-12-27:

- TypeScript (`tsc --noEmit`)
- Vite production build (`vite build`), 75 modules transformed
- Route/source smoke check for all active redesign route families

Port 8000 was checked and was free. Uvicorn was not started because no
frontend verification required the backend. No AI, speech, or research model
was loaded. `node_modules` and `dist` remain ignored and untracked.

## Phase 12 — approval-gated final acceptance

The remaining acceptance items require a separately approved live scope:
authenticated backend/database checks, real microphone and audio playback,
and optional model-backed inference. They must be run one at a time with a
port check and a memory check before any speech inference. No such services
were started in this recovery session.
