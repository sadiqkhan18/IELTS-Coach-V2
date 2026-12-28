# ML Model Acceptance

## Archive fingerprints

| Archive | SHA-256 | Dataset / algorithm | Production status |
|---|---|---|---|
| `early_warning_v2_20261226_211750.zip` | `3800365adddd93e7c7c36df45deba5ddf4055959b0115ceec892b0449f4b4db3b` | OULAD / Random Forest | Research-only |
| `pronunciation_v2_20261227_071540.zip` | `3eaa20475ddb5e8e3a8c2ab0c3dd84f068a2fb5908808eeb936447b05f6b0e04` | SpeechOcean762 / frozen Wav2Vec2 features + Random Forest | Research-only |
| `writing_v2_20261227_080803.zip` | `55da750c0a450b3a3064b9b568cb42e063e1362e618c4e7e804d63e9e0d91fce` | IELTS Task 2 / TF-IDF + Ridge | Research-only |

## Fresh inference

`python scripts\verify_phase06_inference.py` loaded the actual extracted artifacts. Results:

- Early warning: 13-feature contract, prediction `0`, probability `0.362986`, threshold `0.45`, 605.22 ms.
- Writing: supported Task 2 essay, research band `0.5`, 1,390.70 ms, `NOT_VALIDATED`.
- Pronunciation: compatible 768-value feature vector, native output `1.869107`, 213.31 ms, `NOT_ENOUGH_EVIDENCE`, no score range.

The pronunciation run demonstrates estimator compatibility from a supplied feature vector, not complete audio-to-feature inference. The calibration gate, model hashes, metrics, label audit, and domain limitations are unchanged. No retraining, threshold changes, or production activation occurred.
