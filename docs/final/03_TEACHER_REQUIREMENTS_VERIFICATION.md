# Teacher Requirements Verification

| Teacher requirement | Actual implementation | Evidence | Compliance |
|---|---|---|---|
| Weakest-phoneme practice list | Pronunciation Lab exposes the exported general practice priorities and links to Phoneme Academy lessons | Phase 06 artifacts, `/pronunciation/catalogue`, route screenshot | PARTIALLY_IMPLEMENTED |
| Early-warning list before fixed cutoff | Support report filters activity and score availability timestamps strictly before the selected cutoff and reports inactivity/reasons/recommendations | Backend tests and `learning-support` route | IMPLEMENTED |
| Pronunciation score range or Not enough evidence | Calibration metadata is surfaced; current supplied calibration is gated as `NOT_ENOUGH_EVIDENCE` | Phase 06 manifest/calibration report and Pronunciation Lab | IMPLEMENTED |
| Writing labels confirmed before training | Audit records original 8,049 rows, eligible rows, label column and provenance limits before TF-IDF/Ridge fitting | Writing manifest, label-audit artifacts, model report | IMPLEMENTED |
| Colab permitted for training | Three supplied Colab archives preserved, hashed, extracted safely, loaded and inferred without retraining | Model inventory and Phase 06 report | IMPLEMENTED |

## Important interpretation

“Weakest phoneme” currently means a general dataset-based practice priority. The pronunciation model does not have a valid calibration gate for personalized learner ranking, so the product does not label a learner’s personal phoneme weaknesses as proven. Likewise, early-warning support rules are live and transparent, while the OULAD classifier is displayed as research-only because OULAD is not an IELTS learner dataset.
