# Early-Warning Leakage Verification

The focused tests in `backend/tests/test_phase06_website_integration.py` and `backend/tests/test_phase02_early_warning.py` were included in the fresh full suite.

Verified behavior:

- Activity exactly on day 30 and after day 30 is excluded from the OULAD feature window.
- Activity exactly at and after the selected timestamp cutoff is excluded from the live support report.
- Scores are eligible only when `score_available_at` is strictly before the cutoff.
- Missing score availability is counted and does not become an invented score.
- Future completed sessions and other-user events are excluded.
- Student-local cutoff dates are converted to UTC consistently; the test uses `Asia/Karachi`.
- The report is deterministic/reproducible for the same owner and cutoff.
- Demographic and outcome columns are rejected from the research feature contract.
- The live support report is rule-based and separate from the OULAD classifier.
- OULAD research activation remains false.

Status: **PASS for fixed-cutoff rule and leakage safeguards; RESEARCH_ONLY for the OULAD classifier.**
