# Free-tier limitations

The free deployment is suitable for a demonstration and controlled testing, not a production SLA.

## Render Free

- Free web services may spin down and restart.
- Free web services do not provide persistent disks, SSH shell access, multiple instances, or paid-plan scaling.
- A Render Free service may therefore lose local PDFs, recordings, Chroma files, and generated runtime data on restart. The Blueprint uses `/tmp` paths and does not hide this limitation.
- Cold starts can make the first health or AI request slow.
- Service-initiated traffic and external API/database usage are subject to platform limits.
- Free Render does not provide the paid-only pre-deploy command, so Alembic runs in the API start command before Uvicorn; a failed migration blocks startup until it is fixed.

## Neon Free

- Confirm the current Console limits before deployment. The official plan documentation currently lists 1 GB PostgreSQL storage per project, 100 CU-hours per project, and 5 GB monthly public network transfer; limits and eligibility can change.
- Neon Free can suspend compute after its allowance or network quota is exceeded.
- Keep the database small: no raw datasets, recordings, private PDFs, model caches, or generated screenshots.
- Use the pooled URL for API traffic and direct URL for migrations.
- Neon Object Storage must be separately enabled and credentialed. The current application has no verified S3/Neon Object Storage adapter, so object-storage persistence is a deployment blocker rather than a claimed feature.

## Application limitations on the free profile

- Ollama/Qwen3 is local-only and disabled in the Render Blueprint.
- Groq is optional, consent-gated, rate-limited, and requires a secret entered in Render.
- Whisper, Piper, MFA, and live Wav2Vec2 extraction are not installed by the production dependency file.
- The three supplied ML artifacts remain research-only; the pronunciation model's native 0-2 output is not an IELTS band.
- No free-tier configuration changes the existing `NOT_ENOUGH_EVIDENCE` safeguards.
