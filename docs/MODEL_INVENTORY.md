# Model inventory

Archives were inspected with ZIP directory listing and manifest/CSV text reads. No serialized model was deserialized, loaded, activated, or copied into V2.

| Package | SHA-256 | Evidence | Gate |
|---|---|---|---|
| `early_warning_v2_20261226_211750.zip` | `3800365adddd93e7c7c36df45deba5ddf4055959b0115ceec892b0449f4b4db3b` | RF/OULAD; 13 strict pre-day-30 activity features; test accuracy 0.6145, F1 0.5465, ROC-AUC 0.6583; manifest says research-only | production false |
| `pronunciation_v2_20261227_071540.zip` | `3eaa20475ddb5e8e3a8c2ab0c3dd84f068a2fb5908808eeb936447b05f6b0e04` | SpeechOcean762, MFA 3.3.10, frozen Wav2Vec2 layer 6/768 features, native 0–2; holdout MAE 0.1886; general practice list present; personalized status `NOT_ENOUGH_EVIDENCE` | production false |
| `writing_v2_20261227_080803.zip` | `55da750c0a450b3a3064b9b568cb42e063e1362e618c4e7e804d63e9e0d91fce` | TF-IDF Ridge; 8,013 eligible essays; holdout MAE 1.1030; examiner provenance unverified; uncertainty gate false | production false |

All three archives contained manifests plus evaluation artifacts. Archive paths were flat and showed no suspicious traversal entries. Model artifact SHA values in manifests were recorded as claims from the manifests; independent artifact hashing was not performed because extraction/activation was not authorized in Phase 01.

The OULAD model must not be interpreted as validated IELTS risk. Pronunciation scores/rankings must not be fabricated when evidence is insufficient. Writing label provenance must be verified before training or production use.
