# Reconstructed research notebooks

The original interactive notebooks were not present in the inspected repository. These notebooks are explicitly reconstructed from the checked-in training scripts, dataset audit manifest, model manifests, and result CSVs; they do not claim to be scans of an original lab notebook.

They cover loading, audit/EDA, missing-value decisions, feature engineering, group-aware splits, candidate comparison, metrics, and artifact save/load paths. Raw datasets are not packaged, so the data-loading cells require the authorized local paths recorded in `data_dictionary.md`. The training scripts remain the executable source of truth:

- `oulad_early_warning_research.ipynb` -> `scripts/train_early_warning_day30.py`
- `ielts_writing_task2_research.ipynb` -> `scripts/train_writing_score_research.py`
- `speechocean762_pronunciation_research.ipynb` -> `scripts/train_speechocean762_phoneme_assessment.py`
