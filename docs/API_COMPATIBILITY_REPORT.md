# API compatibility report

The V2 backend source preserves the old FastAPI route registration, request/response schemas, authentication dependencies, and frontend Fetch service paths. The active route tree in `App.tsx` remains available for later shell redesign.

Compatibility is source-level verified, not live-database verified. A live V2 health check was not claimed because the separate PostgreSQL database has not been created/configured in this workspace. The backend's explicit missing-`DATABASE_URL` guard is retained to prevent accidental use of the old database.

The intended local endpoints are `http://127.0.0.1:8001` and `http://127.0.0.1:5174`; the frontend API base is set through `VITE_API_BASE_URL`.
