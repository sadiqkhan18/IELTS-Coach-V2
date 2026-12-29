# Security and Privacy Report

## Verified controls

- Passwords are hashed by the backend authentication service; plaintext passwords are not stored or documented.
- Bearer tokens are required for learner routes and are held by the frontend auth service; tokens are not committed.
- SQL queries for practice, essays, recordings, history, vocabulary, Tutor conversations, phoneme progress, and Library annotations are scoped to the authenticated user.
- Shared books are readable by authenticated learners; private uploads are owner-scoped.
- PDF upload validates extension/signature/size/structure, checks rights confirmation, enforces per-user quota, and uses generated storage keys rather than user path input.
- Library reader responses use private/no-store cache headers and authenticated retrieval.
- Research endpoints are authenticated and manifest-gated; production activation is false.
- Tutor cloud use requires consent/quota handling. Groq is configured in the local environment but credentials were never logged; the current provider status probe did not establish reachability.
- CORS and frontend origins are configured through environment settings; no secrets appear in source or reports.
- Git ignore rules exclude `backend/.env`, runtime models/caches, recordings, browser output, and local calibration CSVs.

## Release audit

The final archive excludes actual `.env` files, password hashes, tokens, database backups, learner records, personal recordings, private uploaded PDFs, raw datasets, `node_modules`, virtual environments, browser caches, and model binaries/caches. Model fingerprints, manifests, integration instructions, and verification scripts are included instead.

## Scope note

This is an application-level audit, not a penetration test or institutional security certification. Production deployment still requires HTTPS, managed secret storage, operational rate limiting, backups, monitoring, and an organization-specific privacy review.

## Final ML audit

Research inference responses expose only a generated execution identifier, manifest artifact digest and latency. Raw essays, recordings and feature vectors are not written to diagnostic logs. All research endpoints remain authenticated, model paths are server-controlled, hashes are checked before deserialization, and `production_activation` remains false.
