# Performance report

The backend health and readiness endpoints returned `ok` and `ready` on port 8001 with PostgreSQL. The frontend was available on port 5174. The live Tutor provider diagnostic measured a response timeout at approximately 92 seconds with a 90-second application limit; this exposed the provider blocker rather than being reported as success. The repaired application now bounds local Tutor requests at 25 seconds and the browser waits 35 seconds for the API contract.

Phase 06 model loading remains lazy. The dashboard does not load research model binaries. No new dependency, LLM weight, speech model, or research dataset was downloaded.
