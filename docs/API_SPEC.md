# API specification

Base: same origin `/api/*` (the web app proxies to the API). Interactive OpenAPI docs: `/docs` on the
API (`http://localhost:8080/docs`). JSON in and out. Errors: `{"detail": "..."}`.

Auth: the `hb_session` httpOnly cookie, or `Authorization: Bearer <token>` (token returned by
register/login). Guests send `X-Device-Id: <uuid>` for ledger endpoints.
Legend: 🔓 public · 👤 signed in · 🧾 owner key (signed-in user, else device id) · 🛡 admin.

## Auth and profiles

| Method | Path | Body | Returns | |
|---|---|---|---|---|
| POST | `/api/auth/register` | `{phone, pin(6 digits), name?, language?, role: seeker\|provider}` | 201 `Me + token`; 409 if phone exists | 🔓 |
| POST | `/api/auth/login` | `{phone, pin}` | `Me + token`; 401 wrong; 429 locked/rate-limited | 🔓 |
| POST | `/api/auth/logout` | – | 204, session revoked, cookie cleared | 👤 |
| GET | `/api/auth/me` | – | `Me` | 👤 |
| POST | `/api/auth/switch` | `{role}` | `Me` (creates the persona's profile if missing) | 👤 |
| PUT | `/api/auth/profiles/seeker` | `{name, city, area, address_note}` | `Me` | 👤 |
| PUT | `/api/auth/profiles/provider` | `{name, trade, skills, areas, city, experience_years, daily_rate, languages, available}` | `Me` | 👤 |
| POST | `/api/auth/pin` | `{pin, new_pin}` | 204; other sessions revoked | 👤 |

`Me = {user: {id, phone, name, language, active_role}, profiles: {seeker: {...}|null, provider: {..., rating, rating_count, jobs_done}|null}}`

## Jobs, responses, conversations

| Method | Path | Body / query | Returns | |
|---|---|---|---|---|
| POST | `/api/jobs` | `{trade?, title?, description?, area?, city?, budget?, scheduled_for?, transcript?}` (trade or a transcript that names one) | 201 `Job + matches[]` | 👤 |
| GET | `/api/jobs` | `mine?, status?, limit≤100, offset` | customer: `{jobs}` (with `responses` count); worker: `{jobs (with score, reasons, my_response), assigned}` | 👤 |
| GET | `/api/jobs/{id}` | – | customer: `+responses[], matches[]`; worker: `+my_response, seeker{name, area, city}` | 👤 |
| POST | `/api/jobs/{id}/responses` | `{status: interested\|declined, note?}` | `{job_id, status}` | 👤 worker |
| POST | `/api/jobs/{id}/assign` | `{provider_id}` | `Job` (assigned) | 👤 job's customer |
| POST | `/api/jobs/{id}/complete` | – | `Job` (done) | 👤 assigned worker |
| POST | `/api/jobs/{id}/rate` | `{rating 1-5, review?}` | `Job` (closed); ledger entry for the worker | 👤 job's customer |
| POST | `/api/jobs/{id}/cancel` | – | `Job` (cancelled) | 👤 job's customer |
| GET | `/api/jobs/{id}/messages` | `provider_id?` (customer), `since?` | `{provider_id, messages[{id, sender_id, body, created_at, mine}]}` | 👤 party |
| POST | `/api/jobs/{id}/messages` | `{body, provider_id?}` | 201 message | 👤 party |

`Job = {id, seeker_id, trade, title, description, area, city, budget, scheduled_for, status, assigned_provider_id, transcript, seeker_rating, seeker_review, created_at, updated_at}`
`Match = {provider_id, name, trade, areas, city, experience_years, daily_rate, jobs_done, rating, score, reasons[]}`

## Notifications, analytics, AI

| Method | Path | Body | Returns | |
|---|---|---|---|---|
| GET | `/api/notifications` | `unread?` | `{unread, items[{id, kind, title, body, link, read_at, created_at}]}` | 👤 |
| POST | `/api/notifications/read` | – | 204 | 👤 |
| POST | `/api/events` | `{name: [a-z_]{2,40}, props: {scalar…}}` | 202 | 🔓 |
| GET | `/api/analytics/summary` | – | `{events: {name: n}, jobs: {status: n}}` | 🛡 `ADMIN_PHONES` |
| POST | `/api/ai/understand` | `{text, lang: hi\|hinglish\|en, intent: post_job, context: {trade?, area?, when?, budget?}}` | `{fields{…, missing[]}, question, complete, engine: rules\|llm}` | 🔓 |

## Wage ledger (worker)

| Method | Path | Notes | |
|---|---|---|---|
| GET/POST | `/api/entries` | list (`employer?`, `month=YYYY-MM`) / create (client id for offline idempotency) | 🧾 |
| GET/PATCH/DELETE | `/api/entries/{id}` | | 🧾 |
| GET/POST | `/api/payments` | a payment settles oldest unpaid workdays for that employer first | 🧾 |
| GET | `/api/summary` | totals and dues by employer | 🧾 |
| GET/PUT | `/api/profile` | spoken work profile | 🧾 |
| GET/POST | `/api/complaints` | complaint letters generated | 🧾 |
| GET | `/api/avatars` | `{avatars, active}` | 🧾 |
| PUT | `/api/avatars/{id}?active=` · POST `/{id}/active` · DELETE `/{id}` | | 🧾 |
| DELETE | `/api/data` | erase every ledger row for the owner | 🧾 |

## Voice

| Method | Path | Notes |
|---|---|---|
| GET | `/api/voice/status` | `{provider, sarvam_configured}` |
| POST | `/api/voice/stt` | multipart audio → text (Sarvam). 503 "key not set" without `SARVAM_API_KEY` |
| POST | `/api/voice/tts` | `{text, lang, speaker}` → audio. 503 without key |

## Operations

| Path | Meaning |
|---|---|
| `GET /api/health` | liveness `{ok, version}` |
| `GET /api/ready` | readiness: DB reachable, latest migration `{ok, db, schema}`; 503 otherwise |
| `GET /api/metrics` | per-process request counts by route/status class and mean latency |

Every response carries `X-Request-Id` (echoes the caller's if sent).

## Versioning and compatibility

Additive changes only within `/api`. Breaking changes get a new path prefix (`/api/v2`) and the old
one stays until the web app and any app clients have moved.
