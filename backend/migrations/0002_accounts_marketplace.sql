-- Accounts with two personas, the jobs marketplace, chat, notifications, analytics and audit.
CREATE TABLE IF NOT EXISTS users (
    id           TEXT PRIMARY KEY,
    phone        TEXT NOT NULL UNIQUE,
    pin_hash     TEXT NOT NULL,
    pin_salt     TEXT NOT NULL,
    display_name TEXT NOT NULL DEFAULT '',
    language     TEXT NOT NULL DEFAULT 'hi',
    active_role  TEXT NOT NULL DEFAULT 'provider' CHECK (active_role IN ('seeker', 'provider')),
    status       TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'blocked')),
    created_at   TEXT NOT NULL,
    updated_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    id          TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL,
    token_hash  TEXT NOT NULL UNIQUE,
    user_agent  TEXT NOT NULL DEFAULT '',
    ip          TEXT NOT NULL DEFAULT '',
    created_at  TEXT NOT NULL,
    expires_at  TEXT NOT NULL,
    revoked_at  TEXT
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);

CREATE TABLE IF NOT EXISTS login_attempts (
    id          TEXT PRIMARY KEY,
    phone       TEXT NOT NULL,
    ip          TEXT NOT NULL DEFAULT '',
    success     INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS login_attempts_phone_idx ON login_attempts (phone, created_at);

CREATE TABLE IF NOT EXISTS seeker_profiles (
    user_id      TEXT PRIMARY KEY,
    name         TEXT NOT NULL DEFAULT '',
    city         TEXT NOT NULL DEFAULT '',
    area         TEXT NOT NULL DEFAULT '',
    address_note TEXT NOT NULL DEFAULT '',
    created_at   TEXT NOT NULL,
    updated_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS provider_profiles (
    user_id          TEXT PRIMARY KEY,
    name             TEXT NOT NULL DEFAULT '',
    trade            TEXT NOT NULL DEFAULT '',
    skills           TEXT NOT NULL DEFAULT '',
    areas            TEXT NOT NULL DEFAULT '',
    city             TEXT NOT NULL DEFAULT '',
    experience_years INTEGER NOT NULL DEFAULT 0,
    daily_rate       INTEGER NOT NULL DEFAULT 0,
    languages        TEXT NOT NULL DEFAULT '',
    available        INTEGER NOT NULL DEFAULT 1,
    rating_sum       INTEGER NOT NULL DEFAULT 0,
    rating_count     INTEGER NOT NULL DEFAULT 0,
    jobs_done        INTEGER NOT NULL DEFAULT 0,
    created_at       TEXT NOT NULL,
    updated_at       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS provider_trade_idx ON provider_profiles (trade, available);

CREATE TABLE IF NOT EXISTS jobs (
    id                   TEXT PRIMARY KEY,
    seeker_id            TEXT NOT NULL,
    trade                TEXT NOT NULL,
    title                TEXT NOT NULL DEFAULT '',
    description          TEXT NOT NULL DEFAULT '',
    area                 TEXT NOT NULL DEFAULT '',
    city                 TEXT NOT NULL DEFAULT '',
    budget               INTEGER NOT NULL DEFAULT 0,
    scheduled_for        TEXT NOT NULL DEFAULT '',
    status               TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'assigned', 'done', 'closed', 'cancelled')),
    assigned_provider_id TEXT,
    transcript           TEXT NOT NULL DEFAULT '',
    seeker_rating        INTEGER,
    seeker_review        TEXT NOT NULL DEFAULT '',
    created_at           TEXT NOT NULL,
    updated_at           TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS jobs_status_trade_idx ON jobs (status, trade);
CREATE INDEX IF NOT EXISTS jobs_seeker_idx ON jobs (seeker_id, created_at);
CREATE INDEX IF NOT EXISTS jobs_provider_idx ON jobs (assigned_provider_id);

CREATE TABLE IF NOT EXISTS job_responses (
    id          TEXT PRIMARY KEY,
    job_id      TEXT NOT NULL,
    provider_id TEXT NOT NULL,
    status      TEXT NOT NULL CHECK (status IN ('interested', 'declined', 'invited')),
    note        TEXT NOT NULL DEFAULT '',
    created_at  TEXT NOT NULL,
    UNIQUE (job_id, provider_id)
);
CREATE INDEX IF NOT EXISTS job_responses_job_idx ON job_responses (job_id);
CREATE INDEX IF NOT EXISTS job_responses_provider_idx ON job_responses (provider_id);

CREATE TABLE IF NOT EXISTS messages (
    id          TEXT PRIMARY KEY,
    job_id      TEXT NOT NULL,
    provider_id TEXT NOT NULL,
    sender_id   TEXT NOT NULL,
    body        TEXT NOT NULL,
    created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS messages_thread_idx ON messages (job_id, provider_id, created_at);

CREATE TABLE IF NOT EXISTS notifications (
    id          TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL,
    kind        TEXT NOT NULL,
    title       TEXT NOT NULL,
    body        TEXT NOT NULL DEFAULT '',
    link        TEXT NOT NULL DEFAULT '',
    read_at     TEXT,
    created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications (user_id, read_at, created_at);

CREATE TABLE IF NOT EXISTS events (
    id          TEXT PRIMARY KEY,
    user_id     TEXT,
    owner_key   TEXT NOT NULL DEFAULT '',
    name        TEXT NOT NULL,
    props_json  TEXT NOT NULL DEFAULT '{}',
    created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS events_name_time_idx ON events (name, created_at);

CREATE TABLE IF NOT EXISTS audit_log (
    id          TEXT PRIMARY KEY,
    actor_id    TEXT,
    action      TEXT NOT NULL,
    entity      TEXT NOT NULL,
    entity_id   TEXT NOT NULL DEFAULT '',
    meta_json   TEXT NOT NULL DEFAULT '{}',
    ip          TEXT NOT NULL DEFAULT '',
    created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS audit_entity_idx ON audit_log (entity, entity_id);
CREATE INDEX IF NOT EXISTS audit_actor_idx ON audit_log (actor_id, created_at);

ALTER TABLE entries ADD COLUMN job_id TEXT;
