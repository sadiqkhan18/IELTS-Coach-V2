# Viva Questions and Answers

**Why was IELTS-Coach developed?**  To give learners one owned workspace for four-skill practice, evidence-aware feedback, progress tracking, vocabulary/library study, and guided Tutor support.

**Why React and TypeScript?**  They provide componentized interactive modules with compile-time contracts while preserving the approved frontend design.

**Why FastAPI and PostgreSQL?**  FastAPI gives typed HTTP contracts and OpenAPI; PostgreSQL gives transactional, relational ownership and progress persistence.

**What is the difference between AI and ML here?**  AI/LLM Tutor generates bounded coaching language. The research ML services are trained estimators with explicit datasets, metrics, and uncertainty gates.

**What does Ollama/qwen3:4b do?**  Ollama runs the local Qwen3 4B model; the Tutor sends grounded learner context with thinking disabled and a 512-token cap. It is not a certified examiner.

**What does Random Forest do?**  It combines many decision trees to estimate a class/regression output. The early-warning model uses OULAD activity features and remains research-only.

**Why OULAD?**  It provides documented educational activity records for a research early-warning experiment. It is not an IELTS dataset, so domain transfer is a limitation.

**How is leakage prevented?**  Early warning uses only records strictly before day 30/cutoff; writing uses prompt-group disjoint partitions; pronunciation uses speaker-disjoint partitions.

**What is SpeechOcean762?**  A speech pronunciation corpus with recordings, phoneme annotations, and native 0–2 scores used by the supplied pronunciation research artifact.

**Why speaker-disjoint splits?**  To prevent the model from learning speaker identity or recording-specific patterns that inflate evaluation.

**What are Wav2Vec2 features?**  Acoustic representations extracted from a frozen pretrained speech encoder; this artifact averages 768-dimensional layer-6 frames over aligned phone boundaries.

**What does forced alignment do?**  It estimates time boundaries between audio and phone labels. Boundaries are timing evidence, not proof of correctness.

**Why uncertainty intervals?**  A prediction without reliable coverage can mislead a learner. The calibration gate therefore returns `NOT_ENOUGH_EVIDENCE` when evidence is insufficient.

**What is TF-IDF?**  Term Frequency–Inverse Document Frequency, a sparse text representation that weights useful terms relative to their document frequency.

**What does Ridge Regression do?**  It fits a linear regression with L2 regularization; the writing artifact predicts a research Task 2 band estimate.

**What do the writing labels represent?**  Publisher-provided band fields in the supplied dataset, audited before training. Examiner provenance is not independently certified.

**What do MAE, RMSE, R², F1, and ROC-AUC mean?**  MAE is average absolute error, RMSE emphasizes larger errors, R² is explained variance, F1 balances precision/recall, and ROC-AUC measures ranking across thresholds.

**Why are research models inactive in production?**  Their domain, calibration, or provenance evidence is insufficient for learner-facing official scoring. Integration is demonstrated but `production_activation=false`.

**How is privacy protected?**  Password hashing, Bearer authentication, user-scoped SQL queries, private PDF ownership, validated uploads, no-store PDF responses, consent/quota controls, and ignored secrets protect the application scope.

**What are the main limitations?**  Physical microphone and audible playback need manual hardware; optional speech resources and Groq are environment-dependent; Tutor latency varies; research models have domain and calibration limitations.
