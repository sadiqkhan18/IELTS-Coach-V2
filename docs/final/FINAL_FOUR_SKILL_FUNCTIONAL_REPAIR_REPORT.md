# Final Four-Skill Functional Repair Report

## Scope and design freeze

This repair continues from commit `dd74932` and preserves the approved HTML reference unchanged. The active React shell, floating dock, navigation order, themes, scenery, typography, Digital Library, Phoneme Practice, Tutor popup, API contracts, PostgreSQL architecture, trained-model safeguards, and existing learner records were not redesigned or replaced with demo data.

## Root causes and implemented repairs

### Speaking and read-aloud audio

The live speech status showed Groq Whisper `whisper-large-v3-turbo` available, but local Whisper, MFA, and Piper were not configured. When cloud audio consent was absent, the service fell through to the missing local model and returned an opaque provider failure. The STT service now returns explicit consent/local-model guidance while preserving the consent gate and Ollama/text fallbacks. Recorded files remain client-side available for retry; read-aloud finalization now creates a playable object URL as soon as the MediaRecorder stop event completes.

Actual microphone capture, audible playback, and real Whisper transcription remain owner-authorized hardware/provider checks. No fabricated transcript, pronunciation score, or band was introduced.

### Writing charts

The existing TaskVisual renderer represented each series as consecutive horizontal spans in one category row, which caused overlapping/ambiguous chart interpretation. Academic bar tasks now use a grouped SVG bar chart with a common percentage axis, separate series colors and legend, exact-value table, responsive horizontal containment, and accessible labels. The original catalog values remain unchanged, including Bus 42/31, Car 38/29, Bicycle 8/18, and Rail 12/22.

### Listening practice

The active `/listening/modules` route was backed by only two legacy modules even though the reviewed advanced catalog already contained three complete mocks. A separate, deterministic practice catalog now exposes 24 original passages across foundation, intermediate, and advanced levels, covering service, campus, workplace, research, transport, public-service, and academic contexts. Each passage has a stable ID, script, reviewed four-question key, options, and explanation. The strict eight-question pilot mock remains unchanged.

Practice submissions now persist the module ID and report accuracy without an IELTS band because a four-question practice cannot support a full 40-question conversion. The strict mock remains the only path using the documented 40-question conversion. Replay/pause/resume/restart/stop/speed state is wired for practice playback; strict mock one-time playback remains separate.

## Verification

- Approved reference SHA-256: `0747CF11713B3DA24CCF8F5CC69A54C8AAF971AF87C505945409B27EDBFDC741`.
- Targeted backend tests: **21 passed**.
- Full backend suite: **183 passed, 3 skipped**.
- TypeScript and Vite production build: passed.
- Live browser smoke: authenticated route rendering, 24 practice titles, Writing SVG render, and zero console errors passed.
- Existing Playwright suite: **2 passed, 1 failed**. The remaining failure is the pre-existing stale Digital Library assertion for `Choose a source and open the page.`; it was not weakened or changed.

## Remaining blockers

- Owner-authorized physical microphone recording, audible playback, and real Groq Whisper submission are not claimed as PASS in this environment.
- MFA pronunciation correctness remains unavailable and the existing NOT_ENOUGH_EVIDENCE safeguards remain active.
- Short-practice result rendering now shows accuracy and an explicit complete-mock message when no band is available; no short-practice band is considered valid.
- The approved design was not independently changed.
