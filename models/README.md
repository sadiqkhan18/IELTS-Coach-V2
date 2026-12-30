# Reviewed research artifacts

These are copies of the manifest-paired Phase 06 artifacts already present in the local runtime. They are included for reproducible submission verification; raw datasets, Wav2Vec2 weights, MFA resources, and caches are not included.

| Folder | Artifact | Dataset | Status |
| --- | --- | --- | --- |
| `early_warning/` | Random Forest classifier | OULAD | Research-only; 13 activity features and day-30 cutoff |
| `writing/` | TF-IDF + Ridge pipeline | IELTS Writing Task 2 essays | Research-only; not an official examiner score |
| `pronunciation/` | Wav2Vec2-feature Random Forest regressor | SpeechOcean762 | Research-only; native 0-2 phone-accuracy scale |

Every serialized artifact is paired with its original `model_manifest.json`. The backend checks the SHA-256 digest and activation policy before loading. Use `python src\verify_models.py` to exercise the existing service against these copies.

The pronunciation feature contract describes frozen `facebook/wav2vec2-base-960h` layer 6, 16 kHz input, 768 pooled dimensions, duration, and canonical phone features. The backbone itself must be downloaded separately from an authorized source if live extraction is ever enabled.
