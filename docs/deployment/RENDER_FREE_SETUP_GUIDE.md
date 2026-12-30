# Render Free setup guide

The Blueprint is `render.yaml`. It defines `ielts-coach-api` as a Free Python web service and `ielts-coach-web` as a Free static site. Render Free web services can sleep, restart, and do not provide persistent disks; this is why user files are not claimed as durable by this configuration.

## 1. Connect the private repository

1. Sign in to Render without selecting a paid plan.
2. Choose **New -> Blueprint** and select the private GitHub repository `sadiqkhan18/IELTS-Coach-V2`.
3. Select branch `master` and review the generated services before applying.
4. Confirm that the API plan is **Free** and that no Render Postgres, disk, worker, or paid resource is present.

## 2. Enter backend secrets in Render

In the API service environment, add:

- `DATABASE_URL`: Neon pooled PostgreSQL URL.
- `MIGRATION_DATABASE_URL`: Neon direct PostgreSQL URL.
- `SECRET_KEY`: a new long random secret, different from local development.
- `GROQ_API_KEY`: the existing owner-controlled Groq key, entered only in Render's secret field.

The Blueprint supplies non-secret values such as `APP_ENV=production`, `GROQ_LLM_MODEL=openai/gpt-oss-20b`, `GROQ_WHISPER_MODEL=whisper-large-v3-turbo`, and `PHASE06_MODEL_ROOT=models`. Do not paste secrets into GitHub, this chat, screenshots, or frontend code.

## 3. Verify the API

On Render Free, paid-only pre-deploy commands are unavailable. The API start command runs the Alembic migration immediately before Uvicorn, so check the deploy log for both steps.

After deployment, use the actual service URL; the expected default is `https://ielts-coach-api.onrender.com` if the service name remains unchanged:

```powershell
Invoke-RestMethod https://ielts-coach-api.onrender.com/health
Invoke-RestMethod https://ielts-coach-api.onrender.com/ready
```

`/ready` must return a successful PostgreSQL response before the frontend is tested. If the service URL differs, update `FRONTEND_URL` and the static site's `VITE_API_BASE_URL`, then redeploy.

## 4. Verify the frontend

The static site build runs `npm ci --prefix frontend && npm run build --prefix frontend`, publishes the root `dist` folder, and rewrites all routes to `/index.html`. Open the actual static URL and refresh `/dashboard`, `/library`, `/speaking`, `/reading`, `/writing`, and `/tutor` directly. Each route must load without a 404.

## 5. Render deployment settings

Keep automatic deploys set to **After CI Checks Pass**. Do not choose a paid instance, persistent disk, private service, background worker, or Render Postgres. Render's official free-plan documentation warns that free services may spin down/restart and have no persistent disks.
