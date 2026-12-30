# IELTS-Coach V2 data dictionary

This document reports values recorded in `docs/ML_APPROVED_SCOPE/PHASE01_DATASET_AUDIT/dataset_audit_manifest.json` and the checked-in model manifests under `storage/models/phase06_runtime/`. Raw datasets and learner data are not included in this repository. Paths beginning with `D:\IELTS PROJECT` or `C:\Users\ENVY\Downloads` are audit-recorded source locations, not release dependencies.

## A. OULAD early-warning research data

Source: [UCI Machine Learning Repository dataset 349](https://archive.ics.uci.edu/dataset/349/open+university+learning+analytics+dataset). The local audit records CC BY 4.0. The dataset is an Open University course-outcome corpus, not an IELTS learner corpus.

### Recorded dimensions

| Table or artifact | Rows | Columns | Notes |
| --- | ---: | ---: | --- |
| `courses.csv` | 22 | 3 | Course presentation lengths |
| `assessments.csv` | 206 | 6 | Assessment definitions; 11 missing dates |
| `studentInfo.csv` | 32,593 | 12 | Course outcome and background fields |
| `studentRegistration.csv` | 32,593 | 5 | Registration and unregistration dates |
| `studentAssessment.csv` | 173,912 | 5 | Submitted assessments; 173 missing scores |
| `vle.csv` | 6,364 | 6 | Virtual-learning-environment resources |
| `studentVle` streamed table | 10,655,280 | 6 | Activity rows; duplicate audit recorded 787,170 exact duplicate rows |
| Audited day-30 candidate | 32,593 | 20 | Metadata artifact; raw data is not packaged |
| Supplied RF split | 10,410 train | 5,931 validation | 9,204 test, as recorded by the model manifest |

The audited candidate columns are `code_module`, `code_presentation`, `gender`, `region`, `highest_education`, `imd_band`, `age_band`, `num_of_prev_attempts`, `studied_credits`, `final_result`, `course_length_days`, `registration_day`, `early_assessment_count`, `early_assessment_mean_score`, `early_assessment_max_score`, `early_assessment_score_count`, `early_vle_clicks`, `early_vle_active_days`, `early_vle_distinct_sites`, and `student_group`. The supplied final Random Forest artifact narrows inference to the following 13 activity features:

| Feature | Type | Description |
| --- | --- | --- |
| `total_clicks` | numeric | Total VLE clicks in the pre-cutoff window |
| `active_days` | numeric | Number of days with activity |
| `unique_resources` | numeric | Distinct VLE resources used |
| `interaction_count` | numeric | Count of recorded interactions |
| `first_active_day` | numeric | First activity day relative to presentation start |
| `max_daily_clicks` | numeric | Maximum clicks on one active day |
| `avg_clicks_per_active_day` | numeric | Mean clicks over active days |
| `week1_clicks` to `week4_clicks` | numeric | Weekly click totals for weeks 1-4 |
| `active_weeks` | numeric | Number of weeks containing activity |
| `days_since_last_activity` | numeric | Days from cutoff to the last observed activity |

Target: the model manifest maps `0` to `Pass or Distinction` and `1` to `Fail or Withdrawn`. The original OULAD `final_result` is four-class (`Pass`, `Withdrawn`, `Fail`, `Distinction`); this binary mapping is specific to the supplied research artifact. Its holdout accuracy is 0.614515 (61.45%). It is not an IELTS band or a learner-facing IELTS risk prediction.

### Missing values, preprocessing, and leakage control

The audit records missing values in `assessments.date` (11), `studentInfo.imd_band` (1,111), `studentRegistration.date_registration` (45), `studentRegistration.date_unregistration` (22,521), `studentAssessment.score` (173), and `vle.week_from`/`week_to` (5,243 each). The streamed VLE table's missing values were not materialized in the audit. The selected activity-only model excludes demographics, identity, future scores, unregistration, and other restricted fields. Numeric aggregation and the saved model pipeline handle the model input contract; the supplied manifest does not report post-aggregation per-feature missing counts, so none are invented here.

The approved model contract is `0 <= date < 30`, with a probability threshold of 0.45 and no student overlap across splits. Records on day 30 or later, post-cutoff interactions, future assessment scores, and target-derived fields are excluded. The audit also notes that a separate candidate metadata artifact used `<= 30`; that operator is not treated as the final model contract. The model remains research-only because OULAD outcomes and features do not validate transfer to IELTS learners.

## B. IELTS Writing Task 2 essays

Source recorded in the training manifest: [`chillies/ielts-writing-task2-essays`](https://huggingface.co/datasets/chillies/ielts-writing-task2-essays), observed revision `fa42fa7a2b02941e002cfbf5146c3176ba21f413`. The local file was `train-00000-of-00001.parquet`, 8,278,510 bytes, SHA-256 `634370b1a7c306bf6154f7294fe0d74f4cc9099243175023da806e2e11614128`. The manifest records the dataset card declaration `CC-BY-4.0` with credit to Writing9 and the publisher. Examiner identity/provenance is not independently verified in the local artifact.

### Dimensions and fields

Original dimensions: 8,049 rows x 11 columns. All 11 recorded fields had zero missing values in the audit:

| Column | Recorded type | Description |
| --- | --- | --- |
| `essay_id` | object | Row identifier |
| `topic` | object | Topic label |
| `question` | object | Writing Task 2 prompt |
| `essay_text` | object | Essay input text |
| `gpt_advices` | object | Dataset feedback field; excluded from model input |
| `gpt_positive_highlights` | object | Dataset feedback field; excluded from model input |
| `overall_band` | float64 | Overall publisher-provided band target |
| `task_achievement_band` | float64 | Criterion label |
| `coherence_cohesion_band` | float64 | Criterion label |
| `lexical_resource_band` | int64 | Criterion label |
| `grammatical_range_band` | int64 | Criterion label |

Processed dimensions: 8,013 eligible essays after excluding 36 zero `overall_band` rows. The saved artifact split is 4,608 training, 1,383 validation, 809 calibration, and 1,213 holdout essays. The target is `publisher_provided_overall_band`, taken from `overall_band`, with a recorded range of 0.5-9.0.

### Preprocessing and features

The pipeline requires `essay_text` and `question`, computes word/sentence/line counts, unique-word counts, average and standard-deviation sentence lengths, type-token ratio, root TTR, long-word ratio, punctuation/connector rates, prompt-term coverage, and prompt Jaccard. TF-IDF represents the text, while the saved pipeline combines the text and documented numeric features before Ridge regression. `essay_id`, `topic`, both GPT feedback columns, and all four criterion columns are excluded from input to avoid leakage. Duplicate rows were zero; 6,964 duplicate-question rows were recorded, so prompt grouping and group-disjoint splits were used. The reported holdout is MAE 1.102988 (1.10 rounded), RMSE 1.326134, and R2 0.209713 (0.2097 rounded). This is a research estimate, not an official IELTS examiner score.

## C. SpeechOcean762 pronunciation research data

Source: [OpenSLR SLR101](https://www.openslr.org/101/). The audit records CC BY 4.0, five independent human experts, and a Mandarin-L1 non-native English corpus. The recorded archive had 5,000 official labeled utterances, 5,245 readable WAV files (245 additional unreferenced WAVs), 31,816 word annotations, and 94,445 phoneme annotations. All matched official audio used 16 kHz, mono WAV; no corrupt WAVs were recorded.

Official train/test partitions each contain 2,500 utterances and 125 speakers with zero speaker overlap. The processed Phase 06 artifact has 70,454 final feature observations: 20,977 train, 7,039 validation, 7,034 calibration, and 35,404 holdout. Matching and alignment exclusions are preserved in the model manifest; no raw audio is in this repository.

### Features and target

The feature contract is frozen `facebook/wav2vec2-base-960h`, 16,000 Hz, layer 6, mean pooling of 768-dimensional frames within verified MFA phone boundaries, plus log segment duration and a canonical ARPAbet phone one-hot feature. MFA version 3.3.10 with `english_us_arpa` is recorded for the supplied artifact. The trained Random Forest Regressor consumes the 768 `audio_000`-`audio_767` columns, `log_duration`, and `base_phoneme`.

The target is SpeechOcean762 native phone accuracy on a 0.0-2.0 scale. It is not an IELTS band. The supplied Random Forest holdout metrics are MAE 0.1886, RMSE 0.3335, and R2 0.07955. Alignment boundaries, transcript evidence, Whisper confidence, and edit distance are not correctness labels. The artifact is research-only; there is no calibrated personal weakest-phoneme ranking or official IELTS pronunciation conversion.

## Release boundary

Raw datasets, private learner records, voice recordings, private PDFs, research archives, model caches, and local environment files are excluded. The release contains hashes, manifests, feature contracts, reproducible scripts, and the reviewed model artifacts needed for the documented smoke test.
