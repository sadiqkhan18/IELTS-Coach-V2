# Known Limitations and Future Work

## Current limitations

- Physical microphone permission, real live speech-to-text, and audible playback were not observed in the headless final run.
- Speech recognition/alignment depends on locally configured optional resources; no new weights were downloaded.
- Groq is optional and disabled without a local key. Ollama Tutor responses are real but can take about 20.96 seconds.
- Early warning is trained on OULAD, not IELTS learners; its research output is not a validated IELTS risk label.
- Pronunciation calibration currently has no width-eligible intervals and returns `NOT_ENOUGH_EVIDENCE`; the general practice list is not a personal weakest-phoneme ranking.
- Writing research metrics are modest, calibration is not eligible, and label examiner provenance is not independently certified. It supports Task 2 research input only.
- Browser speech synthesis and listening playback are synthetic/inspectable practice aids, not secure official exam audio.
- Full security certification, penetration testing, production HTTPS/secret management, and institutional privacy review are outside this local phase.
- Three backend tests are skipped by environment/resource guards; the final report does not reinterpret them as passed.

## Future work requiring approval

Validate speech resources and microphone workflows on real hardware; collect an ethically approved IELTS learner dataset; improve speaker/group calibration; independently verify writing labels; evaluate Tutor quality with a bounded protocol; add operational observability and production secret management; and obtain explicit approval before activating any research model for learner-facing scoring.
