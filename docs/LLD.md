# LLD: Hunar Bol (low-level design)

Status: living document; matches the code at the commit it was last changed in (see PROJECT.md).
Read with HLD.md (the why) and DATABASE_DESIGN.md (the tables).

## 1. Repository layout

```
hunar-bol/
├── docker-compose.yml            web :3000 + api :8080, one command, no keys
├── .env.example                  every variable, placeholders only
├── .github/workflows/            ci.yml (tests, build, compose smoke) · deploy.yml (dev → smoke → approve → prod)
├── scripts/smoke.sh              end-to-end smoke test for any deployed URL
├── backend/                      FastAPI service (Railway)
│   ├── Dockerfile · railway.json · requirements.txt
│   ├── migrations/NNNN_*.sql     forward-only schema changes
│   ├── app/
│   │   ├── main.py               app, router wiring, /api/health|ready|metrics, CORS
│   │   ├── config.py             env → Settings (read on each call, so tests can override)
│   │   ├── db.py                 Conn adapter: SQLite or PostgreSQL, `?` placeholders, now_iso()
│   │   ├── migrate.py            applies migrations, records schema_migrations
│   │   ├── deps.py               optional_user / current_user / device_id (owner key) / client_ip
│   │   ├── security.py           scrypt PIN hash, session tokens, sliding-window rate limiter
│   │   ├── observability.py      request ids, JSON logs, security headers, metrics, Sentry hook
│   │   ├── routers/              auth, jobs, inbox (notifications, events, analytics, AI), ledger routers, voice
│   │   └── services/             nlu (rules), llm (optional), matching, records (audit/event/notify), sarvam
│   └── tests/                    pytest; runs on SQLite and, with TEST_DATABASE_URL, PostgreSQL
└── frontend/                     Next.js 15 (Vercel)
    ├── app/                      routes (one folder per screen)
    ├── components/               AppShell, PersonaSwitch, jobs/*, avatar/*, assistant/*, ui/* (shadcn)
    ├── lib/                      auth.tsx, sync.ts (offline outbox), speech.ts, i18n.tsx, avatar/*
    └── locales/*.json            10 languages; hi = Devanagari, hinglish = Latin, en = English
```

## 2. Backend modules

### 2.1 Request pipeline

`observability.observe` middleware → (optional CORS) → router → dependency chain → handler →
`db.connect()` context (commit on success, rollback on exception) → response with `X-Request-Id`
and security headers → one JSON log line.

### 2.2 Identity and ownership (`deps.py`)

| Dependency | Returns | Used by |
|---|---|---|
| `optional_user` | user dict or `None`. Token from `Authorization: Bearer` or the `hb_session` cookie; session must be unrevoked, unexpired, user `active`. | AI, events |
| `current_user` | user dict, else **401** | auth (me/switch/profiles/logout/pin), jobs, notifications, analytics |
| `device_id` | owner key: `u:<user_id>` when signed in, else validated `X-Device-Id` (guest) | ledger routers (entries, payments, profile, complaints, avatars, summary, DELETE /api/data) |

Guest → account: `auth._claim_device` re-keys the guest's ledger rows to `u:<id>` on register and
login (profile only if the account has none), so nothing typed before sign-in is lost.

### 2.3 Auth (`routers/auth.py`, `security.py`)

- Phone normalised to the last 10 digits, must match `^[6-9]\d{9}$`. PIN `^\d{6}$`.
- `hash_pin`: scrypt N=2^14, r=8, p=1, 32-byte key, 16-byte random salt per user.
- Session: `secrets.token_urlsafe(32)` → client; only `sha256(token)` stored. 30 days. Cookie
  `hb_session` is httpOnly, SameSite=Lax, `Secure` when `COOKIE_SECURE=true`. The same token is
  returned in the JSON body for non-browser clients (tests, smoke script, future Android app).
- Lockout: 5 failed attempts per phone in 15 min → 429. Every attempt is written to `login_attempts`
  (the failed one is committed before the 401 is raised).
- Rate limit: 20 auth requests/min/IP, in process (`RateLimiter`; swap for Redis when >1 replica).
- Persona: `users.active_role`; `POST /switch` creates the empty profile for the new persona the
  first time. Both profiles can exist; switching never deletes data.
- Change PIN revokes every other session.

### 2.4 Jobs marketplace (`routers/jobs.py`)

State machine (enforced in handlers, 409 on illegal transitions):

```
          seeker POST /jobs
                 │
               open ──(seeker /cancel)──► cancelled
                 │ seeker /assign {provider_id}
             assigned ──(seeker /cancel)──► cancelled
                 │ assigned provider /complete
               done
                 │ seeker /rate {1..5}          (also allowed from assigned)
              closed ──► provider rating_sum/count += , jobs_done += 1
                         ledger entry (amount = budget, unpaid) for the provider, once per job
```

Authorisation rules:

| Action | Who |
|---|---|
| view job | seeker who posted it; any provider while `open`; the assigned provider afterwards (others get 404, not 403, so ids do not leak) |
| respond | a provider (has a provider profile), not the job's seeker, job `open`; upsert on (job, provider) |
| assign / rate / cancel | the job's seeker |
| complete | the assigned provider |
| messages | seeker (must name `provider_id` unless assigned) or that provider; thread key = (job_id, provider_id) |

Creating a job: explicit fields win; anything missing is filled from `transcript` by
`services.nlu.understand_job`. Trade is required (422 with a question if absent). Top 5 matched
providers get a `job_match` notification.

### 2.5 Matching (`services/matching.py`)

```
score = 50·[trade equal] + (25·[job area ⊂ provider areas] or 10·[same city])
      + 4·avg_rating (3.5 for new workers) + min(experience_years, 10)
      + 0.5·min(jobs_done, 20) + (+5 if daily_rate ≤ budget, −5 if above)
```

Candidates: `provider_profiles WHERE trade = ? AND available = 1` (index `provider_trade_idx`),
excluding the seeker. The `reasons` list (trade / area / city) is returned so the UI can say why a
job was shown. Same scorer ranks the provider's feed.

### 2.6 Notifications, analytics, audit (`services/records.py`, `routers/inbox.py`)

- `notify(user, kind, title, body, link)`: kinds `job_match`, `job_response`, `job_assigned`,
  `job_done`, `job_rated`, `job_cancelled`, `message`. Inbox polls `/api/notifications?unread=true`.
- `event(name, user, props)`: server-side funnel events (`signup`, `login`, `switch_role`,
  `job_posted`, `job_response`, `job_assigned`, `job_done`, `job_closed`, `message_sent`,
  `ai_understand`) plus whitelisted client events via `POST /api/events` (scalar props only, max 10).
- `audit(actor, action, entity, id, meta, ip)`: register, login, login_failed, logout, switch_role,
  change_pin, job create/assign/complete/rate/cancel, respond_*. Append-only; never updated.

### 2.7 AI gateway (`/api/ai/understand`, `services/nlu.py`, `services/llm.py`)

Input `{text, lang, intent: "post_job", context}` → output
`{fields: {trade, area, when, part_of_day, budget, missing[], title}, question, complete, engine}`.
`llm.extract_job` is used only when `AI_API_KEY` is set; any exception falls back to rules, so the
endpoint never fails because a provider is down. `context` carries earlier answers so the
conversation fills the form one question at a time. Questions exist in `hi` (Devanagari),
`hinglish` and `en`. Details: AI_ARCHITECTURE.md.

### 2.8 Database layer (`db.py`, `migrate.py`)

- `Conn.execute(sql, args)` takes `?` placeholders; for PostgreSQL they become `%s`
  (psycopg 3, `dict_row`). Rows behave as mappings on both engines.
- SQL kept to the shared subset: `TEXT/INTEGER/REAL`, `ON CONFLICT ... DO UPDATE`, `CASE`, `COALESCE`.
- Timestamps come from `now_iso()` (UTC, `YYYY-MM-DDTHH:MM:SSZ`), so string ordering = time ordering.
- Migrations run at start-up and as Railway's pre-deploy command; versions in `schema_migrations`.

## 3. Frontend modules

| Module | Responsibility |
|---|---|
| `lib/auth.tsx` | `AuthProvider` mirrors `/api/auth/me`; `api()` JSON helper (cookie + `X-Device-Id`, turns API `detail` into a readable message); login/register/logout/switchRole/saveProfile. Logout clears the ledger cache on this phone. |
| `components/AppShell.tsx` | Persona-aware navigation (worker: home, jobs, dues, avatar; customer: my jobs, inbox, account, help), unread badge (30 s poll), persona switch in sidebar/menu, sign-in entry. |
| `components/PersonaSwitch.tsx` | Two-option radio group; switching routes to the persona's home. |
| `components/jobs/VoiceJobComposer.tsx` | Mic → `createBestRecognizer` → `/api/ai/understand` (with `context`) → speaks the question → editable fields → "haan" or Post → `POST /api/jobs`. |
| `app/jobs/page.tsx` | Customer: composer + my jobs. Worker: assigned work + matched open jobs (20 s poll). |
| `app/jobs/[id]/page.tsx` | Detail per role, worker cards, assign, complete, rate (stars), job chat (5 s poll). |
| `app/inbox`, `app/account`, `app/login` | Notifications; both profiles + persona + sign-out; phone + PIN forms. |
| `lib/sync.ts` | Offline outbox for the ledger (unchanged); the cookie makes it user-scoped automatically. |

## 4. Error model

FastAPI default: `{"detail": "<message>"}` for 4xx/5xx; validation errors are a list
(`detail[0].msg`). The web client shows `detail` text directly, so messages are written for people
("this number already has an account, please log in"). 401 = not signed in, 403 = signed in but
not allowed, 404 = missing or not visible, 409 = state conflict, 422 = invalid input, 429 = rate
limit or lockout, 503 = dependency not ready (`/api/ready`, voice without key).

## 5. Configuration

All variables are in `.env.example`. None is required to start. Production must set
`DATABASE_URL`, `COOKIE_SECURE=true`; optional `AI_*`, `SARVAM_API_KEY`, `SENTRY_DSN`,
`ADMIN_PHONES`, `CORS_ORIGINS`. The web app needs `BACKEND_URL` at **build** time (Next.js rewrite).
