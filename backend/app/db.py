"""SQLite storage. One file, created on first use; every row belongs to one device id."""
import os
import sqlite3
from contextlib import contextmanager
from typing import Iterator

from app.config import get_settings

SCHEMA = """
CREATE TABLE IF NOT EXISTS entries (
    id          TEXT PRIMARY KEY,
    device_id   TEXT NOT NULL,
    date        TEXT NOT NULL,          -- YYYY-MM-DD
    employer    TEXT NOT NULL,
    site        TEXT NOT NULL DEFAULT '',
    hours       REAL,
    amount      INTEGER NOT NULL CHECK (amount > 0),
    paid        INTEGER NOT NULL DEFAULT 0 CHECK (paid >= 0),
    transcript  TEXT NOT NULL DEFAULT '',
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_entries_device ON entries (device_id, date);

CREATE TABLE IF NOT EXISTS payments (
    id          TEXT PRIMARY KEY,
    device_id   TEXT NOT NULL,
    date        TEXT NOT NULL,
    employer    TEXT NOT NULL,
    amount      INTEGER NOT NULL CHECK (amount > 0),
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_payments_device ON payments (device_id, date);

CREATE TABLE IF NOT EXISTS complaints (
    id          TEXT PRIMARY KEY,
    device_id   TEXT NOT NULL,
    employer    TEXT NOT NULL,
    amount_due  INTEGER NOT NULL CHECK (amount_due >= 0),
    days        INTEGER NOT NULL DEFAULT 0,
    channel     TEXT NOT NULL DEFAULT '',   -- print, share, copy
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_complaints_device ON complaints (device_id, employer);

CREATE TABLE IF NOT EXISTS avatars (
    id          TEXT PRIMARY KEY,
    device_id   TEXT NOT NULL,
    config      TEXT NOT NULL,              -- the avatar description as JSON (no image)
    is_active   INTEGER NOT NULL DEFAULT 0,
    updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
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
    updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
"""


def init_db(path: str | None = None) -> None:
    path = path or get_settings().db_path
    if path != ":memory:":
        os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    with sqlite3.connect(path) as conn:
        conn.executescript(SCHEMA)


@contextmanager
def connect(path: str | None = None) -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(path or get_settings().db_path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
