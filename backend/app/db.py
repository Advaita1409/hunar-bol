"""Database access for SQLite (local, Docker, tests) and PostgreSQL (Railway).

Set DATABASE_URL=postgresql://... to use PostgreSQL; otherwise DB_PATH (SQLite file) is used.
Queries are written once with "?" placeholders; for PostgreSQL they are rewritten to "%s".
Rows behave like dicts on both engines (row["col"], dict(row)).
"""
import os
import re
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Any, Iterator

from app.config import get_settings


def now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def is_postgres() -> bool:
    url = get_settings().database_url
    return url.startswith("postgres://") or url.startswith("postgresql://")


class Conn:
    """A tiny adapter so routers use one API for both engines."""

    def __init__(self, raw: Any, pg: bool):
        self.raw = raw
        self.pg = pg

    def commit(self) -> None:
        self.raw.commit()

    def execute(self, sql: str, args: Any = ()):
        if self.pg:
            cur = self.raw.cursor()
            cur.execute(sql.replace("?", "%s"), tuple(args))
            return cur
        return self.raw.execute(sql, tuple(args))

    def executescript(self, sql: str):
        if self.pg:
            with self.raw.cursor() as cur:
                cur.execute(sql)
        else:
            self.raw.executescript(sql)


def _clean_url(url: str) -> str:
    """psycopg rejects unknown query keys (Vercel's Supabase integration adds e.g. `supa=`)."""
    from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

    url = url.replace("postgres://", "postgresql://", 1)
    parts = urlsplit(url)
    keep = {"sslmode", "connect_timeout", "application_name", "options", "target_session_attrs"}
    q = [(k, v) for k, v in parse_qsl(parts.query) if k in keep]
    if not any(k == "sslmode" for k, _ in q) and "localhost" not in parts.netloc and "127.0.0.1" not in parts.netloc:
        q.append(("sslmode", "require"))
    return urlunsplit(parts._replace(query=urlencode(q)))


_migrated = False


def ensure_migrated() -> None:
    """Serverless hosts (Vercel) may not run start-up hooks, so the first connection in each
    process applies pending migrations. Cheap when up to date: one SELECT."""
    global _migrated
    if _migrated:
        return
    _migrated = True
    from app.migrate import migrate

    migrate()


def _open() -> Conn:
    s = get_settings()
    if is_postgres():
        import psycopg  # imported only when PostgreSQL is used
        from psycopg.rows import dict_row

        # prepare_threshold=None: Supabase's pooler (transaction mode, port 6543) does not keep
        # server-side prepared statements between transactions.
        url = _clean_url(s.database_url)
        raw = psycopg.connect(url, row_factory=dict_row, prepare_threshold=None, connect_timeout=10)
        if s.db_schema:
            if not re.fullmatch(r"[a-z_][a-z0-9_]{0,40}", s.db_schema):
                raise ValueError("DB_SCHEMA must be a simple lowercase name")
            # SET LOCAL lasts for this transaction only, which is what the Supabase transaction
            # pooler supports; every connect() block is one transaction.
            raw.execute(f'SET LOCAL search_path TO "{s.db_schema}"')
        return Conn(raw, True)
    path = s.db_path
    if path != ":memory:":
        os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    raw = sqlite3.connect(path)
    raw.row_factory = sqlite3.Row
    raw.execute("PRAGMA foreign_keys = ON")
    raw.execute("PRAGMA journal_mode = WAL")
    return Conn(raw, False)


@contextmanager
def connect() -> Iterator[Conn]:
    ensure_migrated()
    conn = _open()
    try:
        yield conn
        conn.raw.commit()
    except Exception:
        conn.raw.rollback()
        raise
    finally:
        conn.raw.close()


def init_db() -> None:
    """Applies pending migrations. Safe to call on every start."""
    global _migrated
    from app.migrate import migrate

    _migrated = True  # this call is the migration; don't let connect() start a nested one
    migrate()
