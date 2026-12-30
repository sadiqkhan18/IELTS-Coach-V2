# Pronunciation Model Card

## Identity

- Name: `pronunciation_wav2vec2_ridge_v3_research`
- Dataset: SpeechOcean762, official OpenSLR SLR101 source
- Target: native phoneme accuracy, scale 0–2
- Backbone: `facebook/wav2vec2-base-960h`
- Runtime contract: 16 kHz mono audio, layer 6, 768-value mean-pooled embeddings, verified MFA phone boundaries
- Model: Ridge regression over standardized embeddings, duration and canonical ARPAbet phone
- Production activation: `false`

## Intended use

This artifact may provide transparent research evidence for a known-text recording when the local Wav2Vec2 runtime and MFA boundary service both succeed. It can support engineering diagnostics and model comparison.

## Prohibited interpretation

The output is not an IELTS band, not a pronunciation confidence percentage, not an accent-quality verdict, and not proof that a specific phoneme was pronounced incorrectly. MFA boundaries segment known text; they do not establish correctness.

## Limitations

SpeechOcean762 is a Mandarin-background corpus containing children and adults. It does not establish performance on Pakistani-English learners or free Speaking answers. The v3 holdout R² is `0.05424`, and the preserved v2 artifact remains available because v3 is not better on every metric. No calibrated personal intervals are enabled.

## Gate

The website exposes native predictions only as `RESEARCH_ONLY_NOT_ENOUGH_EVIDENCE`. The Speaking examiner keeps Pronunciation `score=null` and withholds the overall coaching band until all four criteria have sufficient validated evidence.
