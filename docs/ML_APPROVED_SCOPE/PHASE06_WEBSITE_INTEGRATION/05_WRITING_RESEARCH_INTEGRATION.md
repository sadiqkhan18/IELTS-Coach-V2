# Writing research integration

The writing research summary now reports the supplied Phase 06 Task 2 manifest and holdout evidence when the runtime artifact is present. The model is a TF-IDF/Ridge research estimate and remains `NOT_VALIDATED` for uncertainty and disabled for production. `POST /ml/research/writing/infer` requires at least 250 words and is separate from the existing AI examiner, annotations, drafts, and learner result flow. No live student submission is automatically scored by this artifact.
