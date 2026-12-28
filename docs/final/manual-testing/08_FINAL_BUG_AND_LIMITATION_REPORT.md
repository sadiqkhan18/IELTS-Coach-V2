# Final Bug and Limitation Report

## Confirmed software defects

No new critical or high-severity software defect was found in the fresh automated/manual-browser evidence. Existing Phase 07.1 fixes remain intact.

## Open verification items

1. Physical microphone permission, recording, playback, live STT, and voice-examiner cycle require the owner’s hardware confirmation.
2. Phoneme and Listening speech synthesis require owner confirmation of audibility; browser API existence is not enough.
3. MFA is not installed/configured and the real MFA test is skipped by design. No download was attempted.
4. Whisper weights, Piper model, Transformers, soundfile, and MFA dictionary/acoustic model are not configured. No resources were downloaded.
5. The second real Tutor turn returned `provider_unavailable` after 37.09s; retry handling passed, but two-turn provider generation is not fully verified.
6. Groq is optional and not configured.
7. Three tests remain skipped for legitimate optional-resource reasons: MFA, real SpeechOcean audio/model, and local Phase 05 writing artifacts.
8. Scikit-learn emits version compatibility warnings because artifacts were trained with 1.6.1 while the environment has 1.7.2; no dependency was changed.

## Final targeted correction (2026-12-28)

- Speaking’s confirmed local blocker is resource configuration, not a fabricated-result fallback: `WHISPER_MODEL_PATH` is empty, no local Whisper weights are present, and Groq is disabled without explicit consent/API configuration. The captured recording is now preserved with a retry action and the UI states that no score was produced.
- Listening synthetic speech now handles voice loading, start/error/end events, cancellation, timeout, and retry-safe section state. The one-question-at-a-time flow is implemented in the advanced workspace, section practice, and legacy mock.
- Tutor correction cards now expose deterministic evidence, a natural alternative when available, Urdu, and concise Roman Urdu. Common correction patterns return immediately with `rule_based_grammar`; the provider is not falsely credited.
- This report and `SPEAKING_LISTENING_TUTOR_IMPROVEMENT_REPORT.md` document the changes. Physical microphone, STT, and audible playback remain `MANUAL_CONFIRMATION_REQUIRED`.
