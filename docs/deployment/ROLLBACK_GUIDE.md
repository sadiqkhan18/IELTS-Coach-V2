# Rollback guide

## Application rollback

1. Identify the last known-good Git SHA from GitHub Actions and the Render deploy history.
2. In Render, choose the last successful deploy and redeploy it, or revert the bad commit in a new reviewed Git commit.
3. Do not force-push, delete history, or edit the production database by hand.
4. Re-run `/health`, `/ready`, login, and a read-only dashboard request before reopening testing.

Recommended Git rollback (creates a new auditable commit):

```powershell
git log --oneline --decorate -10
git revert <bad-commit-sha>
git push origin master
```

Render should wait for CI checks before deploying the revert.

## Database rollback

Alembic migrations must be backward-compatible with the currently deployed application. Prefer expand/contract migrations: add nullable columns or tables first, deploy code, backfill safely, then remove old fields in a later release. Do not run `alembic downgrade` against Neon production without an explicit backup/restore plan and owner approval.

If a migration fails, keep the old service version running where possible, inspect the migration logs, and fix the migration in a new commit. Never reset or delete the Neon branch as a rollback shortcut.

## Files and RAG

The current Render profile does not promise durable local files or Chroma state. If object storage is enabled later, verify object keys and ownership before rollback. Never restore a private PDF, recording, or learner database export into a public bucket or Git commit.
