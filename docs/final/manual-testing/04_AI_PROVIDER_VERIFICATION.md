# AI Provider Verification

## Configuration inspected

- Ollama model: `qwen3:4b`
- `OLLAMA_THINK=false`
- `OLLAMA_NUM_PREDICT=512`
- Groq LLM: `openai/gpt-oss-20b`
- Groq Whisper: `whisper-large-v3-turbo`
- Groq is enabled in the Git-ignored local environment and remains consent-gated.
- No key, token, or secret was printed.

## Bounded live diagnostic

The fresh live diagnostic is documented in the detailed report:
[`04_GROQ_PROVIDER_VERIFICATION.md`](04_GROQ_PROVIDER_VERIFICATION.md).
It used bounded requests only:

| Turn | Input type | Provider | Latency | Result |
|---|---|---|---:|---|
| 1–8 | Consecutive Tutor conversation | `groq:openai/gpt-oss-20b` | 640–969 ms; 799 ms average | All eight returned non-empty answers |
| 9 | Grammar correction | `groq:openai/gpt-oss-20b` | Bounded | One validated correction with natural alternative and Roman Urdu |
| 10 | Speaking feedback | `groq:openai/gpt-oss-20b` | Bounded | Four criteria returned |
| 11 | Writing feedback | `groq:openai/gpt-oss-20b` | Bounded | Four criteria; coaching-estimate label preserved |
| comparison | Local fallback | `ollama:qwen3:4b` | 6,599 ms | Actual non-empty local response |

The provider boundary makes one Groq request and then one Ollama request only
when Groq fails. The new regression simulates a Groq 429 and verifies exactly
that sequence without retrying Groq.

The existing Tutor UI remains retryable and does not stay indefinitely loading. Audio was not uploaded because no explicitly authorized audio fixture was present; live Whisper verification remains a user-hardware/manual check.
