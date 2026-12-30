# Speaking Band Integration Report

Date: 2026-12-30

## Implemented path

1. The existing Groq Whisper consent path and local Whisper fallback remain unchanged.
2. Accepted recordings are still persisted under the authenticated learner’s recording directory.
3. Speaking transcript/timing analytics continue to provide coaching estimates for Fluency and Coherence, Lexical Resource, and Grammatical Range and Accuracy.
4. When a saved recording, MFA and Wav2Vec2 are all usable, the backend can attach real MFA boundaries and Wav2Vec2 native research predictions to the response.
5. The pronunciation response remains explicit `NOT_ENOUGH_EVIDENCE`; it is never silently converted into an IELTS Pronunciation score.
6. The existing four-criterion gate continues to withhold the overall Speaking band when Pronunciation is not validated.
7. Reanalysis continues to update the same `PracticeSession` and completion event rather than creating a duplicate history entry.

## Evidence fields

The saved response includes the method, runtime status, phone boundaries, frame counts and native 0–2 research predictions when available. It also preserves the limitation message. A low native prediction is not displayed as a verified pronunciation mistake.

## Current live outcome

Wav2Vec2 extraction was executed successfully with real audio. MFA executable/model registration was verified, and the Windows cache permission issue was fixed by routing MFA’s writable root to the ignored project cache. A fresh one-utterance MFA alignment exceeded the 180-second bounded timeout on this host, so no live Speaking band was fabricated.

The honest current result is therefore:

```text
Fluency and coherence: coaching estimate available from transcript/timing
Lexical resource: coaching estimate available from transcript/LLM fallback
Grammatical range and accuracy: coaching estimate available from transcript/LLM fallback
Pronunciation: NOT_ENOUGH_EVIDENCE
Overall Speaking band: withheld
```

## Remaining blockers

- MFA single-utterance alignment must complete within the configured timeout on the deployment host.
- Independent Pakistani-English labelled audio is required before activating pronunciation criterion scoring.
- Groq API availability is environment-dependent; the current health probe reported the Groq service configured but not reachable, so local fallback behavior remains required.

## Verification

- Backend: `197 passed, 3 skipped, 19 warnings`.
- Frontend TypeScript/Vite build: passed.
- Playwright browser regression: `10 passed`.
- No frontend design files, layout, colors, typography, animations, Tutor bird, navigation or existing model artifacts were changed.
