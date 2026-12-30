# Pronunciation Model Improvement Report

Date: 2026-12-30  
Status: retrained research candidate; **not promoted to production scoring**

## Data and split

The candidate was retrained from the audited cached Wav2Vec2 phoneme embeddings generated from official SpeechOcean762 material. The source dataset digest is `313e663e27f154649bfa5614220db68ab1d61a2205bd4f74b0d754ee2b30f6b3`.

| Quantity | Value |
|---|---:|
| Candidate phoneme observations | 55,166 |
| Official train observations | 27,293 |
| Validation observations | 5,465 |
| Official test holdout observations | 27,873 |
| Fit speakers | 100 |
| Validation speakers | 25 |
| Holdout speakers | 125 |
| Speaker overlap | 0 |

The script is [retrain_pronunciation_model.py](../../scripts/retrain_pronunciation_model.py). It writes the ignored local package under `storage/models/phase09_pronunciation_v3` and does not modify the read-only source dataset.

## Candidate

`pronunciation_wav2vec2_ridge_v3_research` uses standardized frozen Wav2Vec2 layer-6 means, segment duration and canonical ARPAbet phone one-hot features. The target remains SpeechOcean762 native phone accuracy on a 0–2 scale. It is not an IELTS score.

| Split | MAE | RMSE | R² | Pearson | Spearman |
|---|---:|---:|---:|---:|---:|
| Validation | 0.18824 | 0.37285 | 0.13292 | 0.36729 | 0.10314 |
| Speaker-disjoint holdout | 0.18525 | 0.34522 | 0.05424 | 0.26522 | 0.04006 |

Candidate model SHA-256: `d5c0939ca9850bd80547047db2e70c79c02328193313207522df88716030f814`.

## Comparison with the preserved Phase 06 artifact

The preserved `pronunciation_colab_v2` Random Forest holdout was MAE `0.18857`, RMSE `0.33351`, R² `0.07955`, Pearson `0.29976`, and Spearman `0.29735`. The v3 candidate slightly improves MAE but worsens the other aggregate holdout measures, so it is not an unqualified improvement and is not activated as an IELTS scorer.

## Decision

The v3 candidate is wired only for real, hash-verified native research evidence after live Wav2Vec2 extraction. The existing safeguards remain active:

- no native-to-IELTS band conversion;
- no personal weakest-phoneme ranking;
- no confidence interval or calibration claim;
- no verified pronunciation error generated from a low native prediction;
- no overall Speaking band while Pronunciation lacks validated evidence.

Independent Pakistani-English recordings with trusted labels remain required before production activation.
