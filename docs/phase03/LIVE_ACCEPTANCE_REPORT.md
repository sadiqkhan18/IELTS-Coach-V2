# Live acceptance report

## Passed

- Isolated `ielts_coach_v2` created from a read-only backup of `ielts_coach`.
- 20 public tables restored; Alembic is at `0010_grammar_activity` head.
- Backend and frontend are running on ports 8001 and 5174.
- PostgreSQL readiness verified through the live `/ready` endpoint.
- Registration, login, wrong-password handling, profile persistence, and dashboard access passed.
- Five required viewport screenshots captured.
- More menu, theme control, Phoneme navigation, console, and overflow checks passed.
- 19 authenticated route families navigated with zero smoke failures.
- Approved HTML fingerprint preserved.
- Old project was not modified; its pre-existing Git status was preserved.

## Partial

The backend pytest suite requires an explicit test `DATABASE_URL` during collection. A disposable SQLite run collected 167 tests and stalled in a long-running test; it was stopped and its temporary database removed. This does not affect the live V2 database or the successful live smoke checks.

## Phase 04 readiness

Phase 03 integration is ready for later feature/model work. Phase 04 was not started automatically.
