# Database configuration

## Source and target

The old project’s local `backend/.env` was read in memory only. It identified the source database as `ielts_coach` on PostgreSQL 17 at `localhost:5432`. Credentials were never printed, committed, or written into V2 configuration.

The source was dumped read-only with PostgreSQL 17 `pg_dump`, then restored into the newly created `ielts_coach_v2` database using `pg_restore --no-owner --no-privileges`. The source database was never dropped, reset, migrated, or otherwise modified.

## Migration state

Alembic configuration uses `backend/alembic`. Both pre- and post-migration checks report:

`0010_grammar_activity (head)`

`alembic upgrade head` completed successfully against `ielts_coach_v2`.

## Safety

The temporary custom-format backup was stored inside V2 storage only during the operation and removed after restore verification. No database dump, password, token, or learner content is tracked by Git.
