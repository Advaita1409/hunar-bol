"""Database access for SQLite (local, Docker, tests) and PostgreSQL (Railway).

Set DATABASE_URL=postgresql://... to use PostgreSQL; otherwise DB_PATH (SQLite file) is used.
Queries are written once with "?" placeholders; for PostgreSQL they are rewritten to "%s".
Rows behave like dicts on both engines (row["col"], dict(row)).
"""
import os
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


def _open() -> Conn:
    s = get_settings()
    if is_postgres():
        import psycopg  # imported only when PostgreSQL is used
        from psycopg.rows import dict_row

        return Conn(psycopg.connect(s.database_url, row_factory=dict_row), True)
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
    from app.migrate import migrate

    migrate()
