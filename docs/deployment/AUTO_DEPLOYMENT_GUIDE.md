# Automatic deployment guide

## GitHub Actions

`.github/workflows/ci.yml` runs on pushes and pull requests targeting `master`. It checks Python compilation, backend tests, reviewed model inference, release safety, TypeScript/Vite build, and Playwright regression tests. The workflow uses an isolated CI SQLite database and never connects to production Neon.

## Render

Both services in `render.yaml` use:

```yaml
autoDeployTrigger: checksPass
```

After connecting the Blueprint to the private repository, Render should wait for the GitHub checks to pass before deploying a `master` commit. Confirm this setting in both service dashboards; do not claim CI-gated deployment until the dashboard shows **After CI Checks Pass**.

## Verification procedure

1. Push a normal verified commit to `master`.
2. Confirm the `IELTS-Coach CI` workflow starts and completes successfully.
3. Confirm both Render services deploy the same commit SHA after CI passes.
4. Open the unchanged frontend URL and check `/health`, `/ready`, login, dashboard, and one harmless read-only route.
5. Confirm the Neon test record created before the deployment is still present.
6. Record the GitHub SHA, Render deploy ID, frontend URL, backend URL, and test outcomes in `PRODUCTION_TEST_RESULTS.md`.

If CI fails, Render must not deploy that commit. Fix the source or workflow, rerun CI, and only then merge/push the verified change.
