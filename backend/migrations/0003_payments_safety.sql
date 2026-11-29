-- Job payments recorded by the Job Provider, user blocks and abuse reports.
ALTER TABLE jobs ADD COLUMN paid_amount INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS blocks (
    user_id     TEXT NOT NULL,
    blocked_id  TEXT NOT NULL,
    created_at  TEXT NOT NULL,
    PRIMARY KEY (user_id, blocked_id)
);
CREATE INDEX IF NOT EXISTS blocks_blocked_idx ON blocks (blocked_id);

CREATE TABLE IF NOT EXISTS reports (
    id           TEXT PRIMARY KEY,
    reporter_id  TEXT NOT NULL,
    reported_id  TEXT NOT NULL,
    job_id       TEXT,
    reason       TEXT NOT NULL,
    note         TEXT NOT NULL DEFAULT '',
    status       TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'actioned')),
    created_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS reports_reported_idx ON reports (reported_id, created_at);
