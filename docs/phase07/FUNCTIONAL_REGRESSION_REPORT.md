# Functional regression report

The targeted regression set passed 66/66 for AI Tutor, providers, grammar, vocabulary, listening, reading, library, phoneme, and Phase 06 model integration. The complete backend suite finished with 173 passed, 3 skipped, and 1 blocked failure. The blocked failure is the pre-existing missing calibration CSV documented in the bug inventory; no test or artifact was altered to hide it.

TypeScript and Vite build passed. Live Chromium smoke passed for registration, dashboard, Tutor, route navigation, Digital Library opening, PDF text search, bookmark persistence, mobile layout, zero horizontal overflow, and zero console errors. Full workflow limits are recorded in the completion report.

The configured `npm run test:e2e -- --list` command reports zero tests in zero files because the repository has no `frontend/e2e` directory. The passing browser evidence came from the dedicated live Chromium verification script, which uses the existing installed Playwright package and does not add a dependency.
