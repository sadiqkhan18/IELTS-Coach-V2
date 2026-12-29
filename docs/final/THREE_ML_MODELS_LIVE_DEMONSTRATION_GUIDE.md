# Three trained ML models — live website demonstration guide

The three models are research-only artifacts, separate from Groq GPT-OSS, Whisper, and Ollama. All research controls require authentication and call the protected `/ml/research/*/infer` endpoints. No research output is an official IELTS score.

## 1. Study plan and early warning

1. Open `http://127.0.0.1:5174/learning-plan` and expand **ML Research Prediction**.
2. Enter all 13 values from a compatible OULAD day-30 research record in the exact displayed feature fields.
3. Click **Run prediction**.
4. The page calls `POST /ml/research/early-warning/infer` and displays the actual Random Forest class, probability, threshold, model version, and latency.

Model: Random Forest Classifier; dataset: OULAD; cutoff: activity window `0 <= date < 30`; threshold: `0.45`. OULAD course outcomes are not IELTS outcomes, and IELTS activity counts must not be mapped into these fields. The current repository has no authorized OULAD feature-row fixture, so the interface deliberately requires a compatible research vector rather than pretending a learner record is OULAD data.

## 2. Pronunciation research

1. Open `http://127.0.0.1:5174/pronunciation` and expand **ML Pronunciation Research**.
2. Provide an authorized precomputed 768-value Wav2Vec2 vector, the aligned base phoneme, and duration.
3. Click **Run research inference**.
4. The page calls `POST /ml/research/pronunciation/infer` and displays the raw 0–2 research estimate and `NOT_ENOUGH_EVIDENCE` status.

The artifact contract is `facebook/wav2vec2-base-960h`, revision `22aad52d435eb6dbaf354bdad9b0da84ce7d6156`, layer 6, 16 kHz, mean pooling within phone boundaries. The current browser recording flow does not run Wav2Vec2 extraction, so the website does not generate vectors, use Whisper text as a substitute, or claim live audio-to-model verification. Personal weak-phoneme ranking and calibrated intervals remain disabled.

## 3. Writing Task 2 research estimate

1. Open `http://127.0.0.1:5174/writing`.
2. Select Task 2 and write at least 250 words.
3. Click **Run ML Research Estimate**.
4. The page calls `POST /ml/research/writing/infer` and displays the actual fitted TF-IDF + Ridge result separately from the Groq examiner feedback.

The model uses the frozen fitted feature pipeline and Task 2 question/essay contract. The output is marked `NOT_VALIDATED`; it is not an official IELTS band and does not replace the existing examiner workflow.

## Five-minute viva sequence

1. Explain the research-only banner and authenticated endpoint boundary (30 seconds).
2. Run an OULAD vector and show class, probability, threshold, and day-30 cutoff (90 seconds).
3. Explain that pronunciation requires genuine acoustic embeddings; show the guarded 768-value contract and `NOT_ENOUGH_EVIDENCE` gate (60 seconds).
4. Enter a Task 2 essay and run the Ridge estimate, then contrast it with the separate Groq feedback (90 seconds).
5. Show the model manifest/version, evaluation metrics, hash verification, and limitations (60 seconds).

## Independent model outputs captured during verification

- Early warning contract vector (`0.5` for each feature): prediction `1`, probability `0.651639`, threshold `0.45`, model `early_warning_colab_v2`.
- Writing verification essay: predicted research band `3.0`, model `writing_colab_v2`, uncertainty `NOT_VALIDATED`.
- Pronunciation feature-vector-only check (`768` supplied values): raw native-scale prediction `1.869107`, model `pronunciation_colab_v2`, evidence `NOT_ENOUGH_EVIDENCE`. This is not live audio verification.

Browser evidence for the three controls is in `docs/final/ml-website-verification/`. The authenticated smoke run executed all three buttons with zero console and page errors.

## Artifact and reliability notes

The extracted, hash-verified artifacts are under `storage/models/phase06_runtime/{early_warning,pronunciation,writing}`. Their model hashes are recorded in each `model_manifest.json`; model loading is lazy and research-gated. The original archives are present under `D:\IELTS-COACH-V2-MODELS` and were opened/enumerated without modification. Each live result now includes an execution identifier and artifact digest prefix for non-sensitive audit evidence. See `PRACTICAL_ML_WEBSITE_INTEGRATION_REPORT.md` for exact metrics and limitations.
