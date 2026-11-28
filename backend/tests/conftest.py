import os

os.environ["HUNARBOL_NO_DOTENV"] = "1"  # tests must not pick up a real key from .env

import pytest
from fastapi.testclient import TestClient


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("DB_PATH", str(tmp_path / "test.db"))
    monkeypatch.delenv("SARVAM_API_KEY", raising=False)
    from app.main import app

    with TestClient(app) as c:
        yield c
