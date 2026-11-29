import os

os.environ["HUNARBOL_NO_DOTENV"] = "1"  # tests must not pick up a real key from .env

import pytest
from fastapi.testclient import TestClient

# Set TEST_DATABASE_URL=postgresql://... to run the whole suite against PostgreSQL (CI does).
PG = os.getenv("TEST_DATABASE_URL", "")


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("DB_PATH", str(tmp_path / "test.db"))
    monkeypatch.delenv("SARVAM_API_KEY", raising=False)
    monkeypatch.delenv("AI_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    if PG:
        import psycopg

        with psycopg.connect(PG, autocommit=True) as c:
            c.execute("DROP SCHEMA public CASCADE")
            c.execute("CREATE SCHEMA public")
        monkeypatch.setenv("DATABASE_URL", PG)
    else:
        monkeypatch.delenv("DATABASE_URL", raising=False)
    from app.main import app

    with TestClient(app) as c:
        yield c
