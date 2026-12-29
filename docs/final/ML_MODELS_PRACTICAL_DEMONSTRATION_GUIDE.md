# Practical Demonstration Guide — Three Trained ML Models

All three controls are authenticated, research-only demonstrations. They use the original hash-verified artifacts and never update official skill scores or Dashboard cards.

## Before starting

```powershell
Set-Location D:\IELTS-COACH-V2
& .\scripts\start_backend.ps1
& .\scripts\start_frontend.ps1
```

Create a disposable account and open `http://127.0.0.1:5174`.

## 1. OULAD Early Warning — Study Plan

1. Open **Study Plan and Early Warning**.
2. Expand **ML Research Prediction**.
3. Enter all 13 values from a genuine compatible OULAD day-30 research record.
4. Click **Run prediction**.
5. Show prediction class, probability, threshold, model version, latency, execution ID and artifact digest.

Contract: OULAD, Random Forest Classifier, day-30 window `0 <= date < 30`, threshold `0.45`, 13 approved features. The website rejects missing, extra or non-finite fields. Never map IELTS activity counts into OULAD fields.

Verified vector demonstration: all values `0.5` returned class `1`, probability `0.651639`, model `early_warning_colab_v2`, latency `44.612 ms`, artifact digest `f5eefd0b...e2717`.

## 2. Pronunciation — Pronunciation Lab

1. Open **Pronunciation Lab**.
2. Expand **ML Pronunciation Research**.
3. Provide an authorized 768-value Wav2Vec2 vector, aligned base phoneme and duration.
4. Click **Run research inference**.
5. Show the native `0–2` output, execution ID, latency and `NOT_ENOUGH_EVIDENCE` status.

Contract: SpeechOcean762, `facebook/wav2vec2-base-960h`, pinned revision `22aad52d435eb6dbaf354bdad9b0da84ce7d6156`, layer 6, 16 kHz, 768 dimensions, mean frames within phone boundaries. The current browser does not extract these vectors. It is a feature-vector demonstration, not live microphone pronunciation detection.

Verified zero-vector demonstration: native output `1.869107`, evidence `NOT_ENOUGH_EVIDENCE`, latency `53.148 ms`, artifact digest `19c7abfb...a695`.

## 3. Writing — Writing Task 2

1. Open **Writing**.
2. Select Task 2.
3. Enter at least 250 words.
4. Click **Run ML Research Estimate**.
5. Contrast the research-only output with the separate examiner coaching result.

Contract: `chillies/ielts-writing-task2-essays`, TF-IDF + Ridge, exact saved feature pipeline and Task 2 question/essay input. The verified essay returned `3.0`, `NOT_VALIDATED`, `26.351 ms`, artifact digest `820b31d8...c3c3`.

## Evidence and limitations

All three website buttons executed with zero console/page errors. Each response contains `execution_id`, `artifact_sha256`, model version and latency. The outputs are not official IELTS scores. Pronunciation has no live acoustic extractor in this environment; Early Warning has no bundled authorized OULAD row; Writing is not examiner-certified and remains `NOT_VALIDATED`.

Supporting screenshots are in `docs/final/ml-website-verification/`.
