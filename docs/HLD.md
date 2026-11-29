# HLD: Hunar Bol (high-level design)

Status: living document. Updated with every architecture change (see PROJECT.md changelog).

## 1. Product in one paragraph

Hunar Bol is a voice-first work platform for India's tradespeople. One account can hold two
personas and switch between them at any time:

- **Job Seeker** (needs work done): a household, shop or contractor who describes a job by voice
  ("Kal subah Janakpuri mein electrician chahiye, paanch sau tak"), sees matched workers, talks to
  them, assigns one, and rates the work.
- **Service Provider / Job Completer** (does the work): a plumber, electrician, mason, painter,
  carpenter, mechanic or technician who gets matched jobs, accepts by voice ("haan"), chats,
  completes the job, and keeps a confirmed wage record, dues, complaint letters and proof of days
  worked for welfare registration.

> Assumption A1: "Job Seeker" means the person seeking to get a job done (demand side), and
> "Service Provider / Job Completer" is the worker (supply side). If the intended meaning is
> different, only labels and the default landing screen change; the data model already supports
> any user holding both profiles.

## 2. Context

```
 Worker / customer phone (Chrome, Android)          Vercel (frontend)               Railway (backend)
 ┌──────────────────────────────┐  HTTPS   ┌───────────────────────────┐ HTTPS ┌────────────────────────┐
 │ Next.js PWA-style web app     │ ───────► │ Next.js app (static + SSR │ ────► │ FastAPI service        │
 │ - voice (browser STT/TTS)     │          │  shell), /api/* rewrite   │       │ - auth, profiles, jobs │
 │ - offline outbox (localStorage)│ ◄─────── │  to Railway (same-origin  │ ◄──── │ - matching, chat, notif│
 │ - 3D avatar (WebGL)           │          │  cookies)                 │       │ - ledger, AI gateway   │
 └──────────────────────────────┘          └───────────────────────────┘       │ - audit, analytics     │
                                                                                └──────┬─────────────────┘
                                                                                       │
                                                       ┌───────────────────────────────┼───────────────────────┐
                                                       ▼                               ▼                       ▼
                                             Railway PostgreSQL             Speech / LLM providers     Logs & metrics
                                             (flat tables, SQL migrations)  (optional: Sarvam, Azure    (Railway logs,
                                                                             Speech, Azure OpenAI)      /api/metrics)
```

Local and Docker runs use SQLite and the browser speech engine, so the app starts with no keys
(Round 2 rule).

## 3. Building blocks

| Block | Responsibility | Tech |
|---|---|---|
| Web app | UI, voice capture/playback, offline outbox, avatar | Next.js 15, React 19, Tailwind 4, shadcn/ui, three.js |
| API | business logic, validation, authz | FastAPI (Python 3.12) |
| Database | system of record | PostgreSQL (Railway); SQLite locally |
| Migrations | ordered, idempotent SQL files | `backend/migrations/*.sql`, `python -m app.migrate` |
| Auth | phone + PIN, server sessions, persona switch | scrypt hashes, opaque session tokens (httpOnly cookie) |
| Matching | rank providers for a job / jobs for a provider | rules-based scoring (trade, area, rating, experience) |
| Conversations | job-scoped chat between the two personas | REST + polling (WebSocket later) |
| Notifications | in-app inbox for job events | table + polling; push later |
| Analytics | product events and funnels | `events` table, `/api/analytics/summary` |
| Audit | who did what, when | append-only `audit_log` |
| AI gateway | NLU, clarifying questions, TTS/STT providers | provider interfaces; rules fallback |
| CI/CD | test, deploy dev, smoke on dev URL, approval, prod | GitHub Actions, Railway CLI, Vercel CLI |

## 4. Key flows

1. **Sign up / login:** phone + 6-digit PIN → session cookie → choose persona (or both).
2. **Seeker posts a job by voice:** speech → text → job draft (trade, area, time, budget) → read-back
   → confirm → `POST /api/jobs` → matching notifies top providers.
3. **Provider responds:** job feed (matched) → "haan" → `POST /api/jobs/{id}/responses` →
   seeker notified → conversation opens.
4. **Assign → complete → rate:** seeker assigns → provider marks done → seeker confirms and rates →
   the job is written into the provider's wage ledger automatically (amount due until paid).
5. **Ledger (provider):** speak workdays and payments, dues, complaint letter, proof of days.
6. **Switch persona:** `POST /api/auth/switch` → UI swaps navigation and home.

## 5. Quality attributes

| Attribute | Approach |
|---|---|
| Works without keys | browser speech, rules NLU, SQLite fallback |
| Low connectivity | offline outbox for ledger; idempotent client ids; small payloads |
| Accessibility | voice for every main task, typed fallback, large targets, screen-reader labels |
| Security | hashed PINs, httpOnly sessions, rate limits, per-user authz, audit, CSP |
| Scalability | stateless API, Postgres indexes, pagination, horizontal Railway replicas |
| Observability | structured logs with request ids, health/ready, metrics, error tracking hook |
| Evolvability | provider interfaces (speech, LLM), profession registry, SQL migrations |

## 6. Risks and open questions

| # | Risk / question | Mitigation |
|---|---|---|
| R1 | Persona meaning (A1) | labels configurable; confirm with team |
| R2 | Browser speech quality for Indic languages | optional Sarvam/Azure Speech behind the same interface |
| R3 | No SMS OTP (cost, DLT registration) | PIN login now; OTP provider later (GAP_ANALYSIS) |
| R4 | Polling for chat/notifications costs battery | WebSocket/SSE in Round 3 |
| R5 | Railway/Vercel need account owner to connect | DEPLOYMENT.md lists exact steps and secrets |
| R6 | Trust and safety in a marketplace (fraud, abuse) | report/block, verification badges planned |
