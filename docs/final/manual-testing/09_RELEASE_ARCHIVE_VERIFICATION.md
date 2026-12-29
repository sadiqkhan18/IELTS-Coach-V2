# Release Archive Verification

## Archive under test

`D:\IELTS-COACH-V2\release\IELTS-Coach-V2-Sadiq-Ullah-34.zip`

The archive was regenerated from the current verified source and extracted into a disposable in-workspace directory using `scripts/verify_release_zip.py`. It contains source, migrations, manifests, tests, startup scripts, shared PDFs, final documentation, diagrams, screenshots, OpenAPI, and model verification instructions.

The release excludes actual `.env` files, API keys, database passwords, tokens, password hashes, learner databases, private uploads, recordings, raw datasets, model binaries/caches, `node_modules`, virtual environments, browser caches, and build output.

The final archive byte size and SHA-256 are recorded in the external sidecar `release/IELTS-Coach-V2-Sadiq-Ullah-34.zip.sha256` and in the final handoff. They are intentionally kept outside the ZIP so the hash does not become self-referential. The three original Colab archives remain at `D:\IELTS-COACH-V2-MODELS` and are not deleted or copied blindly into the release.

Status before owner hardware confirmation: **PASS for archive integrity/content; CONDITIONAL for overall project acceptance.**

## Navigation, Reading and Library upgrade evidence

`docs/final/NAVIGATION_READING_AND_LIBRARY_UPGRADE_REPORT.md` records the
verified dock/More lifecycle, compact Reading panels, focused reader controls,
page-aware PDF ingestion and current authorized-book limitation. New sanitized
screenshots are under `docs/final/manual-testing/evidence/` with the
`navigation-upgrade-` prefix. No temporary Playwright output, private learner
data or unlicensed book files are included in the distributable archive.
