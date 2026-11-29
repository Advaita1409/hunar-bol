-- Provider ledger tables (existed before migrations were introduced; IF NOT EXISTS keeps old databases working).
CREATE TABLE IF NOT EXISTS entries (
    id          TEXT PRIMARY KEY,
    device_id   TEXT NOT NULL,
    date        TEXT NOT NULL,
    employer    TEXT NOT NULL,
    site        TEXT NOT NULL DEFAULT '',
    hours       REAL,
    amount      INTEGER NOT NULL CHECK (amount > 0),
    paid        INTEGER NOT NULL DEFAULT 0 CHECK (paid >= 0),
    transcript  TEXT NOT NULL DEFAULT '',
    created_at  TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_entries_device ON entries (device_id, date);

CREATE TABLE IF NOT EXISTS payments (
    id          TEXT PRIMARY KEY,
    device_id   TEXT NOT NULL,
    date        TEXT NOT NULL,
    employer    TEXT NOT NULL,
    amount      INTEGER NOT NULL CHECK (amount > 0),
    created_at  TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_payments_device ON payments (device_id, date);

CREATE TABLE IF NOT EXISTS complaints (
    id          TEXT PRIMARY KEY,
    device_id   TEXT NOT NULL,
    employer    TEXT NOT NULL,
    amount_due  INTEGER NOT NULL CHECK (amount_due >= 0),
    days        INTEGER NOT NULL DEFAULT 0,
    channel     TEXT NOT NULL DEFAULT '',
    created_at  TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_complaints_device ON complaints (device_id, employer);

CREATE TABLE IF NOT EXISTS avatars (
    id          TEXT PRIMARY KEY,
    device_id   TEXT NOT NULL,
    config      TEXT NOT NULL,
    is_active   INTEGER NOT NULL DEFAULT 0,
    updated_at  TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_avatars_device ON avatars (device_id);

CREATE TABLE IF NOT EXISTS profiles (
    device_id   TEXT PRIMARY KEY,
    name        TEXT NOT NULL DEFAULT '',
    phone       TEXT NOT NULL DEFAULT '',
    city        TEXT NOT NULL DEFAULT '',
    skills      TEXT NOT NULL DEFAULT '',
    experience  TEXT NOT NULL DEFAULT '',
    daily_rate  TEXT NOT NULL DEFAULT '',
    langs       TEXT NOT NULL DEFAULT '',
    updated_at  TEXT NOT NULL DEFAULT ''
);
