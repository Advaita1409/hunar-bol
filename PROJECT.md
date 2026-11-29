# Hunar Bol: project overview

Voice-first work platform for India's tradespeople. One account, two roles, switchable at any time:
**Job Seeker** (the worker who wants work) and **Job Provider / Hiring User** (the person who hires).
Built for the Build for Bharat hackathon (Round 2: 27–30 Nov 2026; theme: Livelihoods and small business).

## Run it

```bash
docker compose up --build     # http://localhost:3000 (no keys, no .env)
```

## Documents

| Doc | What |
|---|---|
| [HLD](docs/HLD.md) | product, context, building blocks, flows, quality attributes, risks |
| [LLD](docs/LLD.md) | modules, state machine, authorisation, matching, error model |
| [Database design](docs/DATABASE_DESIGN.md) | flat tables, indexes, migration strategy |
| [API spec](docs/API_SPEC.md) | every endpoint |
| [AI architecture](docs/AI_ARCHITECTURE.md) | voice + NLU pipeline, provider comparison and recommendation |
| [Security](docs/SECURITY.md) | controls and known gaps |
| [Deployment](docs/DEPLOYMENT.md) | local, Railway, Vercel |
| [CI/CD](docs/CI_CD.md) | workflows, approval gate, secrets |
| [Testing](docs/TESTING.md) | what is tested and how |
| [Gap analysis](docs/GAP_ANALYSIS.md) | Round 2 compliance, functional/NFR/security/deploy/monitoring/AI gaps |
| [UI/UX guidelines](docs/UI_UX_GUIDELINES.md) | design principles and patterns |
| [Concept](docs/concept.md), [TRD](docs/TRD.md), [Pitch](docs/pitch-deck.md), [Demo script](docs/demo-script.md) | product and submission material |

## Architecture at a glance

Next.js 15 web app (Vercel) → same-origin `/api` → FastAPI (Railway) → PostgreSQL (Railway;
SQLite locally). Optional providers: Sarvam (Indic speech), OpenAI/Azure OpenAI (understanding).
Everything optional has a free fallback.

## Decisions

| # | Decision |
|---|---|
| D1 | Roles (confirmed by the owner 29 Nov): **Job Seeker** = worker; **Job Provider / Hiring User** = hirer. Stored API ids are unchanged: `provider` = Job Seeker, `seeker` = Job Provider. Only labels changed; mapping documented in `frontend/lib/auth.tsx`. |
| D2 | Every page requires sign-in. Before login only `/login` (sign-in / create account) renders, with no navigation, routes or data. After login: the app shell and the role's home (Job Seeker → `/`, Job Provider → `/jobs`), or the page originally requested. |
| D3 | Header-first navigation: main destinations in the top bar; a secondary sidebar (menu button) holds every page, the role switch and the language. Phone keeps the bottom bar with the mic. |
| D4 | Branches → environments: `dev` → Dev (Railway `dev` + Vercel preview/Dev URL); `main` → Production, deployed only after CI, a Dev smoke test and manual approval (GitHub Environment `production`). |
| D5 | Dev and Prod run the same code, the same migrations and the same config keys; only values differ. |
| D6 | Hosting (29 Nov, Railway trial ended): **Vercel** for the web app and the FastAPI API (Python functions), **Supabase PostgreSQL** for data. One Vercel project per app per environment: `hunar-bol-api-dev` / `hunar-bol-web-dev` (Dev, https://hunar-bol-web-dev.vercel.app) and `hunar-bol-api` / `hunar-bol-web` (Prod). Each API project gets its own Supabase database via `DATABASE_URL` or the integration's `POSTGRES_URL` (pooler; prepared statements off). Migrations run on the API's first connection. Docker Compose (SQLite) stays the one-command local path. |
| D7 | Supabase free plan allows one database here, so Dev and Prod share it with **separate schemas**: `DB_SCHEMA=dev` on `hunar-bol-api-dev`, `DB_SCHEMA=prod` on `hunar-bol-api`. Same migrations in each schema; `SET LOCAL search_path` per transaction (pooler-safe). Risk: one outage or quota affects both, and Dev credentials can reach Prod; move Prod to its own project on a paid plan before real users. |

## Assumptions

- A2: "Falcon Dev URL" = the stable URL of the dev deployment (Vercel preview alias pointing at the
  Railway dev API); the pipeline smoke-tests it before the production approval.
- A3: Phone + 6-digit PIN is acceptable for the prototype; OTP comes in Round 3.

## Changelog

Update this list with every architecture, schema, API, deployment or feature change.

| Date | Change | Type |
|---|---|---|
| 2026-11-29 | Moved hosting to Vercel + Supabase (D6); Dev live; pipeline rewritten for Vercel projects | deployment |
| 2026-11-29 | Job payments, block/report, delete account; migration 0003 | feature, schema, security |
| 2026-11-29 | Roles renamed Job Seeker / Job Provider (D1); header-first navigation (D3); dev→Dev, main→Prod pipeline with UAT smoke + approval (D4) | feature, deployment |
| 2026-11-29 | Sign-in required for every page (D2) | security |
| 2026-11-29 | Voice: worker answers "haan / nahi / kaam ho gaya" on the job page; Saathi takes job requests from any screen (customer → composer, worker → matched jobs); worker avatars on customer cards; customers land on their jobs | feature |
| 2026-11-29 | Frontend: sign-in/sign-up, persona switch, voice job posting with clarifying questions, worker job feed, job detail with chat, inbox, account | feature |
| 2026-11-29 | API: change PIN takes the new PIN in the body; analytics restricted to `ADMIN_PHONES`; client IP from proxy-resolved address | security, API |
| 2026-11-29 | Backend: accounts with two personas, sessions, lockout, rate limit; jobs, matching, responses, chat, notifications, events, audit; `/api/ai/understand` | feature, API |
| 2026-11-29 | Schema: migration 0002 (users, sessions, login_attempts, seeker/provider profiles, jobs, job_responses, messages, notifications, events, audit_log, entries.job_id) | schema |
| 2026-11-29 | Database layer: SQLite or PostgreSQL via `DATABASE_URL`; forward-only SQL migrations (0001 baseline) | architecture |
| 2026-11-29 | Observability: request ids, JSON logs, security headers, `/api/ready`, `/api/metrics`, optional Sentry | architecture |
| 2026-11-29 | Deployment: `railway.json`, `vercel.json`, CI (SQLite + Postgres + compose smoke), deploy pipeline with manual approval | deployment |
| 2026-11-28 | Clay-portrait avatars on a light studio backdrop | feature |
| 2026-11-27 | Avatars API, Docker `BACKEND_URL` fix, docs | feature |
| 2026-11-27 | Workshop redesign, 3D Avatar Studio, Saathi voice assistant | feature |
