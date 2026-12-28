# Physical Hardware Verification

## Current status

**MANUAL_CONFIRMATION_REQUIRED.** The headless browser can report that `MediaDevices.getUserMedia`, `MediaRecorder`, and `speechSynthesis` APIs exist, but that does not prove microphone permission, actual recording, audible playback, or live speech-to-text. No physical result is claimed as passed.

## Owner test procedure

1. Open `http://127.0.0.1:5174/speaking` in Chrome at 100% zoom.
2. Choose a Speaking Part 1 topic and click **Start recording**.
3. Allow microphone permission when Chrome asks.
4. Speak for at least 10 seconds, for example: “I am preparing for the IELTS examination because I want to improve my English communication skills.”
5. Click **Stop recording** and confirm the recording duration/player appears.
6. Click **Play recording** and confirm the recorded voice is audible.
7. Submit for available transcription/analysis.
8. Confirm whether the transcript is real speech, then inspect grammar, fluency, filler, speed, pause, and uncertainty messages.
9. Reopen the saved attempt from **History** and play it again.
10. Open **Phoneme Academy**, hear one word and sentence, record a phoneme, and confirm whether playback is audible.
11. Open **Listening**, play one question, and confirm whether synthetic speech is audible.
12. Open the Tutor voice control and, if desired, record one voice question.

## Record after owner confirmation

| Capability | Owner observation | Status |
|---|---|---|
| Microphone permission | Pending owner confirmation | MANUAL_CONFIRMATION_REQUIRED |
| Real spoken recording | Pending owner confirmation | MANUAL_CONFIRMATION_REQUIRED |
| Recorded-audio playback | Pending owner confirmation | MANUAL_CONFIRMATION_REQUIRED |
| Live speech-to-text | Pending owner confirmation and configured STT resource | MANUAL_CONFIRMATION_REQUIRED |
| Phoneme word/sentence playback | Pending owner confirmation | MANUAL_CONFIRMATION_REQUIRED |
| Listening playback | Pending owner confirmation | MANUAL_CONFIRMATION_REQUIRED |
| AI examiner voice cycle | Pending owner confirmation | MANUAL_CONFIRMATION_REQUIRED |

If a capability fails, record the exact UI error and do not replace it with a fabricated transcript or score.
