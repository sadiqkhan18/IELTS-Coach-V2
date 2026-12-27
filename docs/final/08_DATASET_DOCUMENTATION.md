# Dataset Documentation

## Proposal datasets

The original proposal names OULAD, SpeechOcean762, IELTS Writing, L2-ARCTIC, and learner history. The current project only uses datasets evidenced by the supplied model manifests and project artifacts; it does not package raw datasets.

## OULAD — early warning

The supplied research archive uses OULAD activity data with a fixed day-30 observation window. The model extracts 13 activity features, uses student-disjoint chronological partitions, and reports holdout/test results. OULAD records are educational activity data, not IELTS learner outcomes. This is why the classifier remains `research_only` and is not used as a production IELTS risk score.

## SpeechOcean762 — pronunciation

The supplied archive records 5,000 official recordings and 94,445 phoneme annotations. After matching and exclusions, 70,454 usable annotations remain. Native labels are on a 0–2 scale. Speaker-disjoint training/validation/calibration/holdout partitions are documented in the manifest. Frozen `facebook/wav2vec2-base-960h` features at layer 6 create 768-dimensional mean-frame embeddings over phone boundaries. MFA alignment is recorded as version 3.3.10.

## IELTS Writing Task 2 essays

The supplied artifact reports 8,049 original rows and 8,013 eligible rows after 36 zero-label exclusions. It records the publisher-provided overall band target and the component columns `overall_band`, `task_achievement_band`, `coherence_cohesion_band`, `lexical_resource_band`, and `grammatical_range_band`. The dataset is declared CC-BY-4.0 in the manifest, but examiner provenance is not independently certified. Prompt grouping, duplicate checks, and group-disjoint partitions are recorded.

## Redistribution and privacy

No raw dataset, personal recording, learner database, or private upload is included in the release archive. Dataset citations, licenses, shape summaries, label audit, split evidence, and limitations are preserved in documentation and model manifests.
