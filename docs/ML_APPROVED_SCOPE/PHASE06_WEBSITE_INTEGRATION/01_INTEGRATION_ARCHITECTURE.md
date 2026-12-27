# Phase 06 integration architecture

The three supplied archives are extracted under the ignored `storage/models/phase06_runtime/` directory. `phase06_model_service.py` reads each manifest, verifies the SHA-256 model hash, enforces `research_only: true` and `production_activation: false`, and loads lazily only when an explicit research endpoint is called. Dashboard and ordinary learner routes do not load model binaries.

The learner-facing early-warning report remains the deterministic, cutoff-owned activity support report. The OULAD model is a separate protected research demonstration. Pronunciation practice remains catalogue-based, and writing remains served by the existing examiner workflow; the supplied models do not silently replace either workflow.
