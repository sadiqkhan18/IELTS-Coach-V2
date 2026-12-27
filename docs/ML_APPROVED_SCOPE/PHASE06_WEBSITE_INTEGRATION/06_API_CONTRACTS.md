# Phase 06 API contracts

- `GET /ml/research/runtime-status` returns availability, manifest version, hash verification, and activation gates without loading models.
- `POST /ml/research/early-warning/infer` accepts `{features: {<13 approved columns>: number}}`.
- `POST /ml/research/writing/infer` accepts `{essay: string, question: string}` and requires 250 words.
- `POST /ml/research/pronunciation/infer` accepts `{embedding: number[768], base_phoneme: string, duration_seconds: number}`.

All responses identify themselves as research-only. Missing artifacts, invalid contracts, and hash failures return a client error and do not fall back to fabricated output. These routes are protected by the existing authentication dependency.
