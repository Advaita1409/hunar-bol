# Database design (flat tables)

Status: living document. Production: PostgreSQL on Railway. Local/Docker/tests: SQLite.
No ERD by design: every table is flat (no nested/JSON-relational modelling except small
`*_json` columns for opaque client data), and relationships are plain id columns.

## Conventions

- Ids: UUID strings (`TEXT`), created by the client where offline-safe (ledger) or by the server.
- Timestamps: ISO-8601 UTC strings (`TEXT`), set by the application (portable across engines).
- Money: integer rupees.
- Ownership: `owner_key` = `u:<user_id>` for signed-in users, or the device id for guests
  (ledger tables keep their historical column name `device_id` for this key).
- Soft rules enforced in the API; hard rules as `CHECK` / `NOT NULL` / `UNIQUE`.
- Both engines: only `TEXT`, `INTEGER`, `REAL`; `ON CONFLICT` upserts; no engine-specific defaults.

## Tables

### Identity

| Table | Columns | Indexes |
|---|---|---|
| `users` | id PK, phone UNIQUE, pin_hash, pin_salt, display_name, language, active_role (`seeker`/`provider`), status (`active`/`blocked`), created_at, updated_at | `users_phone_uq` |
| `sessions` | id PK, user_id, token_hash UNIQUE, user_agent, ip, created_at, expires_at, revoked_at | `sessions_user_idx`, `sessions_token_uq` |
| `login_attempts` | id PK, phone, ip, success (0/1), created_at | `login_attempts_phone_idx (phone, created_at)` |
| `seeker_profiles` | user_id PK, name, city, area, address_note, created_at, updated_at | PK |
| `provider_profiles` | user_id PK, name, trade, skills, areas, city, experience_years, daily_rate, languages, available (0/1), rating_sum, rating_count, jobs_done, created_at, updated_at | `provider_trade_idx (trade, available)` |

### Marketplace

| Table | Columns | Indexes |
|---|---|---|
| `jobs` | id PK, seeker_id, trade, title, description, area, city, budget, scheduled_for, status (`open`/`assigned`/`done`/`closed`/`cancelled`), assigned_provider_id, transcript, seeker_rating, seeker_review, created_at, updated_at | `jobs_status_trade_idx (status, trade)`, `jobs_seeker_idx`, `jobs_provider_idx` |
| `job_responses` | id PK, job_id, provider_id, status (`interested`/`declined`/`invited`), note, created_at, UNIQUE(job_id, provider_id) | `job_responses_job_idx`, `job_responses_provider_idx` |
| `messages` | id PK, job_id, provider_id (thread key = job + provider), sender_id, body, created_at | `messages_thread_idx (job_id, provider_id, created_at)` |
| `notifications` | id PK, user_id, kind, title, body, link, read_at, created_at | `notifications_user_idx (user_id, read_at, created_at)` |

### Provider ledger (existing, now user-scoped)

| Table | Columns | Indexes |
|---|---|---|
| `entries` | id PK, device_id (owner_key), date, employer, site, hours, amount, paid, transcript, job_id, created_at | `idx_entries_device (device_id, date)` |
| `payments` | id PK, device_id, date, employer, amount, created_at | `idx_payments_device` |
| `profiles` | device_id PK, name, phone, city, skills, experience, daily_rate, langs, updated_at | PK |
| `complaints` | id PK, device_id, employer, amount_due, days, channel, created_at | `idx_complaints_device` |
| `avatars` | id PK, device_id, config (JSON text), is_active, updated_at | `idx_avatars_device` |

### Operations

| Table | Columns | Indexes |
|---|---|---|
| `events` | id PK, user_id NULL, owner_key, name, props_json, created_at | `events_name_time_idx (name, created_at)` |
| `audit_log` | id PK, actor_id NULL, action, entity, entity_id, meta_json, ip, created_at | `audit_entity_idx (entity, entity_id)`, `audit_actor_idx (actor_id, created_at)` |
| `schema_migrations` | version PK, name, applied_at | PK |

## Migration strategy

- Files: `backend/migrations/NNNN_description.sql`, applied in order, each in a transaction.
- Runner: `python -m app.migrate` (also run at API start-up). Records each version in
  `schema_migrations`; already-applied versions are skipped, so it is safe to run on every deploy.
- Railway runs it as the pre-deploy command, so a failed migration stops the release.
- Rules: forward-only; additive first (add column / table / index), backfill in the app, remove in
  a later release (expand → migrate → contract). Never edit an applied file; add a new one.
- Rollback: deploy the previous image (schema stays compatible because changes are additive).
- Dialect: SQL is kept to the common subset of SQLite and PostgreSQL. The connection layer maps
  `?` placeholders to `%s` for PostgreSQL.

## Data lifecycle and privacy

- PINs: scrypt (N=2^14, r=8, p=1) with a per-user salt; never logged.
- Session tokens: random 32 bytes; only the SHA-256 is stored; 30-day expiry; revoked on logout.
- `DELETE /api/data` removes all ledger rows for the owner; account deletion (planned) removes
  profiles and anonymises jobs/messages for the other party.
- `login_attempts` and `events` are retained 90 days (cleanup job planned, see GAP_ANALYSIS).
