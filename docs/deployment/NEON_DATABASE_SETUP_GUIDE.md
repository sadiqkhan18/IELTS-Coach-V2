# Neon Free PostgreSQL setup guide

Create a new Neon project named `ielts-coach-db` on the Free plan. Choose a region close to the Render service. Do not import local student records, recordings, passwords, or private PDFs.

## Connection strings

Neon provides a pooled connection string and a direct connection string. Put the pooled URL in Render's `DATABASE_URL` and the direct URL in `MIGRATION_DATABASE_URL`. Keep both values in Render's encrypted environment-variable store.

The application uses `psycopg` and SQLAlchemy. Neon URLs should use the PostgreSQL SSL settings supplied by the Neon Console. Do not hand-edit or remove Neon SSL parameters unless the provider documentation explicitly requires it.

## Apply migrations

The Render Blueprint runs:

```text
python -m alembic -c alembic.ini upgrade head
```

Alembic uses `MIGRATION_DATABASE_URL` when it is set; otherwise it falls back to `DATABASE_URL`. The API uses `DATABASE_POOL_SIZE=2`, `DATABASE_MAX_OVERFLOW=0`, `pool_pre_ping`, and a bounded recycle period to limit free-tier connections and recover after idle suspension.

For a manual first migration from a trusted local shell, never print the URL:

```powershell
$env:DATABASE_URL = '<temporary Neon direct URL>'; $env:MIGRATION_DATABASE_URL = $env:DATABASE_URL
python -m alembic -c alembic.ini upgrade head
Remove-Item Env:DATABASE_URL,Env:MIGRATION_DATABASE_URL
```

On Render Free, paid-only pre-deploy commands are unavailable. The Free Blueprint therefore runs the migration in the API start command immediately before Uvicorn. If a migration fails, the API intentionally does not start; inspect the deploy log and fix it through a reviewed commit or an owner-approved manual migration.

## Persistence checks

After deployment, create one disposable test account and verify only authorized test data: registration/login, student preferences, practice results, activity events, tutor history, library metadata, reading progress, bookmarks, and timestamped scores. Delete the test account/data after verification. Do not use real private learner data for the first deployment test.

Neon's current Free plan limits and object-storage availability can change. Confirm the plan in the Neon Console before enabling any storage feature; do not continue if the Console requests a paid upgrade or card for the selected operation.
