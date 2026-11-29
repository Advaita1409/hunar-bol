-- One-time codes sent to a mobile number (login / sign-up / delete account).
CREATE TABLE IF NOT EXISTS otp_codes (
    id                 TEXT PRIMARY KEY,
    phone              TEXT NOT NULL,
    purpose            TEXT NOT NULL CHECK (purpose IN ('login', 'delete')),
    code_hash          TEXT NOT NULL,
    attempts           INTEGER NOT NULL DEFAULT 0,
    expires_at         TEXT NOT NULL,
    consumed_at        TEXT,
    signup_token_hash  TEXT,
    ip                 TEXT NOT NULL DEFAULT '',
    created_at         TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS otp_phone_idx ON otp_codes (phone, created_at);
