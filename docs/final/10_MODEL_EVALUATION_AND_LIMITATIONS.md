# Model Evaluation and Limitations

All values below are from the supplied manifests and evaluation artifacts. They are not new estimates from Phase 08.

## Model fingerprints and demonstrations

| Model archive | Dataset / algorithm | SHA-256 | Actual inference | Production |
|---|---|---|---|---|
| `early_warning_v2_20261226_211750.zip` | OULAD / Random Forest | `3800365adddd93e7c7c36df45deba5ddf4055959b0115ceec892b0449f4b4db3b` | Compatible 13-feature input; prediction `0`, probability `0.362986`, threshold `0.45`, about 322.74 ms in the final script run | No; research-only |
| `pronunciation_v2_20261227_071540.zip` | SpeechOcean762 / Wav2Vec2 layer 6 + Random Forest | `3eaa20475ddb5e8e3a8c2ab0c3dd84f068a2fb5908808eeb936447b05f6b0e04` | Compatible 768-feature input; native prediction `1.869107`, about 80.34 ms in the final script run; uncertainty `NOT_ENOUGH_EVIDENCE` | No |
| `writing_v2_20261227_080803.zip` | IELTS Task 2 / TF-IDF + Ridge | `55da750c0a450b3a3064b9b568cb42e063e1362e618c4e7e804d63e9e0d91fce` | Supported essay input; predicted research band `0.5`, about 417.94 ms in the final script run; `NOT_VALIDATED` | No |

The three predictions were produced by the actual deserialized artifacts, not dummy estimators or hardcoded outputs. The inference run emitted a scikit-learn 1.6.1-versus-installed-1.7.2 compatibility warning; no dependency was reinstalled. The compatibility shim is documented by Phase 06 and keeps activation disabled.

## Early warning evaluation

Holdout/test metrics: accuracy **0.614515**, precision **0.524663**, recall **0.570285**, F1 **0.546524**, false-positive rate **0.355087**, warning rate **0.442742**, ROC-AUC **0.658323**, PR-AUC **0.570001**. Training/validation/testing sizes are 10,410 / 5,931 / 9,204 with zero student overlap. The principal limitation is domain transfer from OULAD to IELTS learners.

## Pronunciation evaluation

The artifact reports holdout MAE **0.1886**, RMSE **0.3335**, R² **0.0796**, Pearson **0.2998**, and Spearman **0.2973**. The calibration report records group coverage **99.3825%**, speaker coverage **90.4%**, mean interval width **1.20924**, and **0** width-eligible intervals. Its gate is false and status is `NOT_ENOUGH_EVIDENCE`; no personal score range or weakest-phoneme claim is promoted.

## Writing evaluation

Holdout metrics: MAE **1.102988**, RMSE **1.326134**, R² **0.209713**, Pearson **0.539758**, Spearman **0.439270**, QWK **0.401529**, within 0.5 band **25.8038%**, within 1 band **49.7939%**. Calibration mean interval width is **5.8447** with **0** eligible intervals; `research_gate` is false and status is `NOT_ENOUGH_EVIDENCE`/`NOT_VALIDATED` as appropriate to the response. It is not an examiner-certified official IELTS scorer.
