# Teacher Demonstration Guide (10–15 minutes)

## Suggested sequence

1. Introduce the IELTS preparation problem and the narrowed, evidence-aware scope.
2. Start the two local services and show `/health` and `/ready`.
3. Register a disposable learner and show the approved dashboard in light and dark themes.
4. Open Speaking or Reading to demonstrate a normal deterministic practice workflow.
   After submission, show the saved result, then Dashboard and History; the same persisted assessment id and band should be visible in each place.
5. Open Phoneme Academy, start a lesson, and submit the deterministic quiz.
6. Open Pronunciation Lab and explain the general practice list versus personal weakness claim; show `NOT_ENOUGH_EVIDENCE`.
7. Open Study Plan and explain strict pre-cutoff activity/score support rules.
8. Run the three actual research demonstrations from the project root:

```powershell
python scripts\verify_phase06_inference.py
```

Use the existing model integration instructions and manifests; the command must load the supplied artifacts and print status/latency, not a hardcoded output. The archives remain outside the source release at `D:\IELTS-COACH-V2-MODELS` and are identified by the fingerprints in `10_MODEL_EVALUATION_AND_LIMITATIONS.md`.

9. Explain early-warning metrics and OULAD transfer limitations.
10. Explain Wav2Vec2 features, speaker-disjoint evaluation, and pronunciation calibration.
11. Show the writing label audit and Task 2 Ridge metrics; state that it is research-only, not examiner-certified.
12. Open the Tutor drawer and, if Ollama is running, send one bounded IELTS question. Show the actual provider metadata and latency.
13. Open Digital Library and reader controls, then explain ownership and PDF validation.
14. Show architecture, database ERD, OpenAPI, test results, and the release manifest.

## Backup path

If Ollama, speech hardware, or a microphone is unavailable, demonstrate the captured Tutor drawer, deterministic Phoneme quiz, Library reader, and stored model evidence. State the environment limitation explicitly. Do not claim a synthetic route proves live speech or provider generation.

## Four-skill repair demonstration

Use `/listening/modules` to show the 24 reviewed practice titles and clearly labelled replay controls, then use `/listening` for the strict mock. On `/writing`, choose Academic Task 1 and show the grouped chart plus exact-value table. Speaking and Reading recording demonstrations require owner-authorized microphone and consented Groq Whisper verification; otherwise show the explicit provider guidance and retry-preserved recording state.

For the nullable Speaking regression, use `docs/final/manual-testing/evidence/speaking-assessment-null-feedback.png` to show that incomplete evidence renders a feedback-only result rather than a white screen. State clearly that this screenshot uses a controlled nullable-response fixture and is not a live score.

## Evidence locations

`docs/final/screenshots/`, `docs/final/openapi.json`, `docs/PHASE06_COMPLETION_REPORT.md`, `docs/PHASE07_1_BLOCKER_RESOLUTION_REPORT.md`, and the model manifests under the ignored local runtime directory.

The fresh final acceptance checklist and conditional hardware status are in `docs/final/manual-testing/01_FINAL_MANUAL_TEST_CHECKLIST.md` and `10_FINAL_ACCEPTANCE_REPORT.md`.

For the Read-Aloud implementation, use `READ_ALOUD_PRONUNCIATION_ANALYSIS_REPORT.md`. Demonstrate the interactive original passage and persisted History result with controlled transcript evidence, then state that phoneme-level pronunciation detection is not complete until owner-authorized audio cases, the compatible MFA/Wav2Vec2 runtime and a validated acoustic evaluation set are available.

The current three-model demonstration guide is `ML_MODELS_PRACTICAL_DEMONSTRATION_GUIDE.md`. It records actual authenticated outputs, execution IDs, artifact hashes and research-only limits. The current final status is Conditional Acceptance, not full pronunciation acceptance.

## Professional Library demonstration

Open Digital Library, show the separated full-length and original-booklet sections, then open a real project-owned booklet with **Read now**. Demonstrate Book map, the current thumbnail, Contents, page search and match navigation, Fit page, Single page, Continuous, Two-page book, Restore position, Reading progress, bookmark/note actions, and Reading focus. State that the current workspace has 23 original booklets and zero owner-authorized 500+ page books; do not present the booklet catalogue as the requested full-length collection. The detailed steps are in `PROFESSIONAL_PDF_READER_USER_GUIDE.md`.
# Practical three-model website demonstration

For the current live controls and five-minute viva sequence, use `THREE_ML_MODELS_LIVE_DEMONSTRATION_GUIDE.md`. It documents the exact pages, buttons, protected endpoints, actual artifact outputs, and research limitations.
