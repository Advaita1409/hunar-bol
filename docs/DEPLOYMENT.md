# Deployment

Three ways to run, from simplest:

| Environment | Web | API | Database | Who uses it |
|---|---|---|---|---|
| Local Docker (judges) | `docker compose up --build` → http://localhost:3000 | :8080 | SQLite in a volume | anyone, no keys |
| Local dev | `npm run dev` in `frontend` (:3000) | `uvicorn app.main:app --reload --port 8080` | SQLite file | developers |
| Dev (Falcon Dev URL) | Vercel preview | Railway `dev` environment | Railway PostgreSQL (dev) | testers, CI smoke |
| Production | Vercel production | Railway `production` environment | Railway PostgreSQL (prod) | users |

## Local

```bash
docker compose up --build          # http://localhost:3000, no .env needed
```

Dev servers:

```bash
cd backend && python3.12 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn app.main:app --reload --port 8080
cd frontend && npm ci && npm run dev    # proxies /api to http://localhost:8080
```

## Railway (API + PostgreSQL)

One-time setup by the account owner:

1. Create a Railway project, e.g. `hunar-bol`. Add a **PostgreSQL** database.
2. Add a service from the GitHub repo with **root directory `backend`**. Railway reads
   `backend/railway.json`: Dockerfile build, `python -m app.migrate` as the pre-deploy command,
   health check `/api/ready`.
3. Create two environments: `dev` and `production` (Project → Environments). Each gets its own
   PostgreSQL.
4. Service variables, per environment:

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (reference variable) |
   | `COOKIE_SECURE` | `true` |
   | `APP_ENV` | `dev` / `production` |
   | `APP_VERSION` | optional, e.g. the git SHA |
   | `ADMIN_PHONES` | optional |
   | `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`, `AI_API_VERSION` | optional (LLM) |
   | `SARVAM_API_KEY` | optional (Indic voice) |
   | `SENTRY_DSN` | optional |

5. Generate a public domain for each environment's service (Settings → Networking). Note the URLs:
   these are `DEV_API_URL` and `PROD_API_URL`.
6. Create a **project token per environment** (Project Settings → Tokens) for GitHub Actions:
   `RAILWAY_TOKEN_DEV`, `RAILWAY_TOKEN_PROD`.

Migrations: applied by the pre-deploy command; a failing migration stops the deploy and the
previous version keeps serving. Rollback: redeploy the previous deployment in Railway (schema
changes are additive, so old code runs on the new schema).

## Vercel (web)

1. Import the GitHub repo in Vercel with **root directory `frontend`** (framework: Next.js).
2. Environment variables:

   | Variable | Preview | Production |
   |---|---|---|
   | `BACKEND_URL` | the Railway **dev** API URL | the Railway **production** API URL |

   `BACKEND_URL` is read at **build** time for the `/api/*` rewrite, so changing it needs a
   redeploy. Because the browser only ever calls its own origin, cookies are first-party and CORS
   is not needed.
3. Optional: add a stable alias for the dev deployment (e.g. `hunar-bol-dev.vercel.app`) and use it
   as the **Falcon Dev URL**.
4. For GitHub Actions: create a Vercel token and note the org and project ids
   (`vercel link` writes them to `.vercel/project.json`): `VERCEL_TOKEN`, `VERCEL_ORG_ID`,
   `VERCEL_PROJECT_ID`. Turn off Vercel's own Git auto-deploys if you want every deploy to go
   through the pipeline (Project → Git → Ignored Build Step: `exit 0`).

## GitHub configuration

See CI_CD.md for the full list of secrets, variables and environments.

## Post-deploy checks

```bash
scripts/smoke.sh https://<falcon-dev-url>
```

Checks health, readiness (DB + migrations), sign-up, posting a job from a transcript, AI
understanding, sign-out and the main screen.
