# `src/` entry points

The production application remains in `backend/app/`; this folder does not fork or replace the FastAPI services. It provides a small, reproducible submission entry point over the reviewed model artifacts copied to `models/`.

Run the smoke test from the repository root:

```powershell
python src\verify_models.py
```

The entry point sets `PHASE06_MODEL_ROOT=models`, calls the existing manifest/hash-gated inference service, and prints only non-sensitive prediction metadata. It does not retrain models, change activation gates, or expose raw essays, audio, credentials, or feature vectors.
