# Phase 07 bug inventory

## Confirmed and repaired

| Priority | Module | Reproduction | Root cause | Repair | Verification | Status |
|---|---|---|---|---|---|---|
| P1 | Floating AI Tutor | Open Ask Tutor, wait for the first conversation, then try to send | The loading effect depended on `conversationId`; setting it triggered cleanup and left `isBusy` true forever | Run initialization from the open state only | Live Playwright drawer send; no console errors | Fixed |
| P1 | AI provider response state | Ask a non-greeting question while Ollama does not return | Provider exceptions were converted to generic rule-based text labelled `rule_based` | Return a truthful `provider_unavailable` message and label it separately | Live provider request and focused unit test | Fixed |
| P1 | AI Tutor timeout contract | Slow provider request | Frontend timed out at 30 seconds while backend could wait 45 seconds, allowing confusing retries | Bounded local Tutor timeout is 25 seconds and frontend waits 35 seconds | Configuration review and live timeout behavior | Fixed |
| P2 | Tutor API input | POST whitespace-only content | Pydantic's minimum length allowed whitespace | Strip and reject blank content with 422 | Focused backend test | Fixed |

## Audited without confirmed defects

Speaking, Listening, Reading, Writing, Grammar, Vocabulary, Phoneme Academy, History, Study Plan, dashboard aggregation, authentication ownership, PDF storage, Phase 06 model gates, startup scripts, and the approved shell were inspected. Existing focused regression suites passed for these areas. No speculative changes were made.

## Remaining blockers

- The installed Ollama model is discoverable and its server is reachable, but a real non-greeting Tutor generation did not return within 90 seconds. The application now reports this honestly; no AI response is fabricated.
- One existing Phase 04 uncertainty test remains blocked by the absent project artifact `storage/models/phoneme_calibration_research_v1/holdout_interval_predictions.csv`. It was not recreated.
- Physical microphone audibility and live speech transcription were not claimed in this run.
