# AI Provider Verification

## Configuration inspected

- Ollama model: `qwen3:4b`
- `OLLAMA_THINK=false`
- `OLLAMA_NUM_PREDICT=512`
- Groq: `OPTIONAL_NOT_CONFIGURED` / disabled without a local key
- No key, token, or secret was printed.

## Bounded live diagnostic

The fresh two-message diagnostic used one disposable authenticated conversation:

| Turn | Input type | Provider | Latency | Result |
|---|---|---|---:|---|
| 1 | IELTS grammar explanation | `ollama:qwen3:4b` | 22,991.98 ms | Actual non-empty provider response; uncertainty metadata present |
| 2 | Follow-up practice activity in same conversation | `provider_unavailable` | 37,090.83 ms | Honest unavailable response; no fabricated provider prose |

Evidence: `evidence/tutor-acceptance-summary.json` and `scripts/final_manual_tutor_acceptance.mjs`.

The existing Tutor UI remains retryable and does not stay indefinitely loading. The second turn is recorded as blocked for “two actual provider-generated turns”; the provider-unavailable handling itself is a PASS. Groq must not be enabled or paid for without authorization.
