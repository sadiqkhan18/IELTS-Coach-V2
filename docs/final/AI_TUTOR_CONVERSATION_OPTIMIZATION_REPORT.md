# AI Tutor Conversation Optimization Report

Date: 2026-12-29

## Scope

The existing AI Tutor behavior was optimized without changing the approved frontend design, routes, voice controls, authentication, database schema, Groq configuration, Ollama fallback, or research-model safeguards.

## Behavior changes

- Added a Tutor-specific system prompt requiring concise, natural replies, no unnecessary headings, at most one follow-up question, and no invented corrections.
- Limited Tutor completions to 320 tokens for Groq and Ollama while leaving the shared provider defaults unchanged for other features.
- Reduced Tutor history to the six most recent messages and reduced retrieved Tutor context to bounded slices.
- Added server-side response cleanup for repeated sentences, headings, unnecessary “no correction” disclaimers, and ordinary replies over 60 words.
- Preserved explicit detailed-answer requests with a larger bounded response allowance.
- Kept confirmed text-pattern corrections automatic and validated provider corrections against exact source offsets.
- Deduplicated repeated corrections and ignored Urdu/Roman Urdu input as English evidence.
- Added synchronous in-flight guards to the floating Tutor, full redesigned Tutor, and legacy Tutor page to prevent rapid duplicate submissions.
- Roman Urdu correction explanations remain available in the full correction details and are shown in the floating Tutor only after an Urdu/Roman Urdu request.

## Live authenticated verification

The V2 backend was started on `127.0.0.1:8001` using the existing configured environment. A disposable authenticated learner and conversation were used. No credentials were printed or changed.

| Learner message | Provider | Corrections | Words | Latency |
| --- | --- | ---: | ---: | ---: |
| `I was today fine.` | rule-based grammar | 1 | 13 | 123 ms |
| `Yesterday I go to university.` | rule-based grammar | 1 | 13 | 44 ms |
| `I am feeling much better today.` | Ollama fallback | 0 | 8 | 28,863 ms |
| Detailed present-perfect/past-simple question | Ollama fallback | 0 | 33 | 36,936 ms |

The configured Groq route was exercised through the consented backend path, but those live requests fell back to `qwen3:4b`; therefore these results are not reported as successful direct Groq generations. The live run confirms concise output and correction behavior, but also exposes an environment/provider latency limitation for the fallback path.

## Automated verification

- `backend/tests/test_ai_tutor.py`
- `backend/tests/test_groq_service.py`
- `backend/tests/test_ollama_service.py`
- Result: 27 focused tests passed.
- Coverage includes ordinary conversational length, detailed-answer allowance, word-order/past-tense/subject-verb corrections, multiple errors, correct sentences, Roman Urdu exclusion, provider fallback, and duplicate-response guards at the UI source level.
- TypeScript check and Vite production build passed.

## Design verification

No CSS, layout, typography, colors, animations, popup dimensions, sidebar, dashboard, voice controls, or approved HTML reference files were changed. The production build completed successfully with the existing frontend design.

## Remaining limitations

- Live direct Groq generation could not be confirmed in this run because the configured Groq request fell through to Ollama. The existing fallback and consent safeguards remain active.
- Physical microphone capture and audible playback remain environment-dependent.
- The deterministic correction catalogue intentionally stays conservative; broader corrections are delegated to the provider and accepted only when exact source offsets validate.
