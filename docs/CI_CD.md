# CI/CD

Two workflows in `.github/workflows/`.

## ci.yml (every pull request and push to main; also called by deploy)

| Job | What it proves |
|---|---|
| `backend` | pytest on **SQLite**, then the same suite on **PostgreSQL 16** (service container) |
| `frontend` | `npm ci`, `tsc --noEmit`, `next build` |
| `compose` | `docker compose up --build` with **no env and no keys**, then `scripts/smoke.sh http://localhost:3000`: exactly what the judges will do |

## deploy.yml (push to main, or run manually)

```
ci ──► deploy-dev ──► smoke-dev ──► [manual approval] ──► deploy-prod (+ prod smoke)
        Railway dev     scripts/smoke.sh   GitHub Environment      Railway production
        Vercel preview  on FALCON_DEV_URL  "production" with       Vercel --prod
        (+ alias)                          required reviewers
```

- `deploy-dev` uses the `dev` environment; `deploy-prod` uses `production`. The approval gate is
  GitHub's **required reviewers** on the `production` environment: the run pauses until a reviewer
  approves in the Actions UI.
- `concurrency: deploy` prevents two deploys racing.
- A failed smoke test on dev stops the pipeline before the approval step.

## One-time GitHub setup (repo owner)

Settings → Environments:

1. **dev**: no protection rules. Variables: `FALCON_DEV_URL` (the Vercel dev URL or alias),
   `DEV_API_URL` (Railway dev API URL), optional `FALCON_DEV_ALIAS` (alias to assign).
2. **production**: Required reviewers = Advaita1409 (and teammates). Optionally restrict to the
   `main` branch. Variables: `PROD_URL`, `PROD_API_URL`.

Settings → Secrets and variables → Actions:

| Kind | Name | Value |
|---|---|---|
| Secret | `RAILWAY_TOKEN_DEV` | Railway project token for the dev environment |
| Secret | `RAILWAY_TOKEN_PROD` | Railway project token for production |
| Secret | `VERCEL_TOKEN` | Vercel personal/team token |
| Secret | `VERCEL_ORG_ID` | from `.vercel/project.json` |
| Secret | `VERCEL_PROJECT_ID` | from `.vercel/project.json` |
| Variable | `RAILWAY_SERVICE` | Railway service name (e.g. `api`) |

Nothing else is needed for CI; it uses no secrets.

## Branching

`main` is deployable. Work on feature branches, open a PR, CI must pass, merge → deploy to dev →
smoke → approve → production. Hotfix: same path (the approval can be given immediately).

## Rollback

Railway: redeploy the previous deployment. Vercel: promote the previous production deployment.
Database: forward-only migrations are additive, so old code runs on the new schema; write a new
migration to undo a change if ever needed.
