-- Username + password accounts (no SMS needed). Phone stays for older accounts; username accounts
-- get a placeholder phone "user:<username>" so the existing UNIQUE NOT NULL phone rule still holds.
ALTER TABLE users ADD COLUMN username TEXT;
ALTER TABLE users ADD COLUMN pw_hash TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN pw_salt TEXT NOT NULL DEFAULT '';
CREATE UNIQUE INDEX IF NOT EXISTS users_username_uq ON users (username);
