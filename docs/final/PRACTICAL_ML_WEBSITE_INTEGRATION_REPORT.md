# Practical ML Website Integration Report

Date: 2026-12-29

## Outcome

The existing hash-verified Phase 06 artifacts are now reachable through compact controls inside the existing Study Plan, Pronunciation Lab, and Writing Task 2 pages. The frontend design system, navigation, model gates, database, Groq/Ollama services, and existing learner-facing support remain unchanged.

## Artifact inventory

| Model | Extracted artifact | SHA-256 from manifest | Dataset | Algorithm | Website location |
| --- | --- | --- | --- | --- | --- |
| Early warning | `storage/models/phase06_runtime/early_warning/early_warning_model.joblib` | `f5eefd0b776a5bf0365b643cffe429407d695a859326de11cf7a2d63166e2717` | OULAD | Random Forest Classifier | `/learning-plan` → ML Research Prediction |
| Pronunciation | `storage/models/phase06_runtime/pronunciation/pronunciation_model.joblib` | `19c7abfdbc5dc258c1763f01f32cb5da2f940a33ca2d5e214a13f0d8bd01a695` | SpeechOcean762 | Wav2Vec2 embeddings + Random Forest Regressor | `/pronunciation` → ML Pronunciation Research |
| Writing | `storage/models/phase06_runtime/writing/writing_model.joblib` | `820b31d8605b1901981e48031bc744a426813f8541cb7b2f857664917688c3c3` | `chillies/ielts-writing-task2-essays` | TF-IDF + Ridge Regression | `/writing` → Run ML Research Estimate |

All manifests state `research_only: true` and `production_activation: false`. Runtime loading re-hashes the artifact before deserialization and caches the loaded model.

## API and contract changes

Existing protected endpoints were retained:

- `POST /ml/research/early-warning/infer`
- `POST /ml/research/pronunciation/infer`
- `POST /ml/research/writing/infer`

Responses include sanitized `execution_id`, `artifact_sha256`, `model_identifier`, `algorithm`, `input_source`, `inference_latency_ms`, and `limitations` fields. Early warning and pronunciation reject invalid feature contracts, including non-finite values. All three endpoints remain authenticated and do not accept arbitrary model paths or files. A successful runtime-status check now reports which verified artifacts have actually loaded in that process.

## Verified evaluation metrics

- OULAD holdout: accuracy `0.6145`, precision `0.5247`, recall `0.5703`, F1 `0.5465`, ROC-AUC `0.6583`, false-positive rate `0.3551`; fixed day-30 activity window and threshold `0.45`.
- SpeechOcean762 holdout: MAE `0.1886`, RMSE `0.3335`, R² `0.0796`, speaker-phone Spearman `0.3650`; personalized calibration gate remains `NOT_ENOUGH_EVIDENCE`.
- Writing Task 2 holdout: MAE `1.1030`, RMSE `1.3261`, R² `0.2097`, QWK `0.4015`; uncertainty gate remains `NOT_VALIDATED`.

## Direct artifact outputs

The actual loaded estimators produced these verification outputs:

- Early warning: compatible 13-value contract vector → prediction `1`, probability `0.651639`, threshold `0.45`, latency `44.612 ms` in the authenticated live API run, execution `phase06-ebb8aac91c6c480289c8998cf81ccbb7`.
- Writing: 250+ word Task 2 verification essay → research estimate `3.0`, latency `26.351 ms`, execution `phase06-8b5464e6c49540a7adc5242548f360ac`.
- Pronunciation: supplied 768-value feature-vector-only check → native-scale prediction `1.869107`, latency `53.148 ms`, execution `phase06-7a5fbb995c9e4dad94fe64c8fede0c95`, evidence `NOT_ENOUGH_EVIDENCE`. This does not verify microphone-to-Wav2Vec2 extraction.

## Safety and evidence status

The fixed-cutoff activity support report remains separate and continues to use only owned records before the selected cutoff. It does not convert IELTS activity into OULAD features. Pronunciation does not convert transcript/timing evidence into a correctness score. Writing does not replace Groq criterion coaching or present its research estimate as an official band.

## Website and regression verification

- Phase 06 runtime/contract/API tests: `29 passed, 1 skipped`.
- TypeScript check and Vite production build: passed.
- Existing visual system was preserved; only compact expandable research controls and result areas were added to the three relevant pages.
- Existing before/after visual evidence remains under `docs/final/visual-restoration/` and `docs/final/manual-testing/evidence/`.
- New authenticated browser evidence is under `docs/final/ml-website-verification/`: `study-plan-early-warning-ml.png`, `writing-task2-ml.png`, `pronunciation-ml-feature-vector-only.png`, and `website-verification-summary.json`. All three controls executed with zero console/page errors.
- Existing Playwright regression: 2 tests passed; 1 unrelated Digital Library expectation failed because the current page did not contain the legacy text `Choose a source and open the page.`
- The approved `ielts-coach-3d (3).html` reference was hash-verified; existing React design tokens and prior approved evidence were preserved.

## Limitations

- No authorized OULAD feature-row fixture is present in the workspace; the early-warning UI requires a user-provided compatible research vector and clearly rejects mapping IELTS counts.
- The current pronunciation browser path does not include the Wav2Vec2/MFA acoustic extraction chain. The UI requires genuine precomputed features and labels the result feature-vector-only.
- Research artifacts remain experimental and are not activated for personalized production scoring.
- The three original archives are present in `D:\IELTS-COACH-V2-MODELS`; ZIP integrity was opened/enumerated and archive SHA-256 values are recorded in the final acceptance report. Extracted verified artifacts were used without modification.
