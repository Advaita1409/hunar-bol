"""Forward-only SQL migrations: `python -m app.migrate`.

Each file in backend/migrations is applied once, in order, inside a transaction, and recorded in
schema_migrations. Railway runs this before each deploy; the API also runs it at start-up.
"""
import logging
import re
import sys
from pathlib import Path

from app.db import connect, now_iso

log = logging.getLogger("hunarbol.migrate")
DIR = Path(__file__).resolve().parents[1] / "migrations"


def _statements(sql: str) -> list[str]:
    body = "\n".join(line for line in sql.splitlines() if not line.strip().startswith("--"))
    return [s.strip() for s in body.split(";") if s.strip()]


def migrate() -> list[str]:
    applied_now: list[str] = []
    with connect() as c:
        c.execute("CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL)")
        done = {r["version"] for r in c.execute("SELECT version FROM schema_migrations")}
    for f in sorted(DIR.glob("*.sql")):
        m = re.match(r"(\d{4})_(.+)\.sql$", f.name)
        if not m or m.group(1) in done:
            continue
        with connect() as c:
            for stmt in _statements(f.read_text()):
                try:
                    c.execute(stmt)
                except Exception as e:
                    # An older SQLite file may already have a column; anything else is a real error.
                    if not c.pg and "duplicate column" in str(e).lower():
                        continue
                    raise
            c.execute("INSERT INTO schema_migrations (version, name, applied_at) VALUES (?,?,?)", (m.group(1), m.group(2), now_iso()))
        applied_now.append(f.name)
        log.info("applied migration %s", f.name)
    return applied_now


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    names = migrate()
    print("applied:", ", ".join(names) if names else "nothing to apply")
    sys.exit(0)
