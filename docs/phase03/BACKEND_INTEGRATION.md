# Backend integration

The existing FastAPI application was started on `127.0.0.1:8001` against `ielts_coach_v2`. V2 CORS was set to the approved frontend origin `http://127.0.0.1:5174`; Groq/model loading remained disabled.

Verified endpoints:

- `/health` → 200
- `/ready` → 200 with PostgreSQL readiness
- `/openapi.json` → 200
- `/docs` → 200
- `/auth/register` → passed
- `/auth/login` → passed
- `/users/me` → passed
- `/dashboard/overview?window=week` → passed

The frontend API service now defaults to port 8001 when `VITE_API_BASE_URL` is not supplied. Existing API paths and response types were preserved.
