import os
import time
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.db import connect, init_db, is_postgres
from app.deps import device_id
from app.observability import LATENCY_MS, METRICS, STARTED, install
from app.routers import auth, avatars, otp, password, safety, complaints, entries, inbox, jobs, payments, profile, summary, voice

VERSION = os.getenv("APP_VERSION", "0.2.0")


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(title="Hunar Bol API", version=VERSION, lifespan=lifespan)
install(app)

# The web app calls the API through its own /api proxy (same origin). CORS is only for extra
# origins listed in CORS_ORIGINS (for example a Vercel preview calling Railway directly).
origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "").split(",") if o.strip()]
if origins:
    app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

for r in (auth.router, password.router, otp.router, safety.router, jobs.router, inbox.router, entries.router, payments.router, summary.router, profile.router, complaints.router, avatars.router, voice.router):
    app.include_router(r)


@app.delete("/api/data", status_code=204, tags=["data"])
def delete_all(dev: str = Depends(device_id)):
    """Deletes every workday, payment and the profile for this owner ("Delete all data" in Settings)."""
    with connect() as c:
        for table in ("entries", "payments", "profiles", "complaints", "avatars"):
            c.execute(f"DELETE FROM {table} WHERE device_id = ?", (dev,))


@app.get("/api/health", tags=["ops"])
def health():
    """Liveness: the process is up."""
    return {"ok": True, "version": VERSION}


@app.get("/api/ready", tags=["ops"])
def ready():
    """Readiness: the database answers and migrations are applied."""
    try:
        with connect() as c:
            v = c.execute("SELECT MAX(version) AS v FROM schema_migrations").fetchone()["v"]
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"database not ready: {type(e).__name__}")
    from app.config import get_settings

    return {"ok": True, "db": "postgres" if is_postgres() else "sqlite", "schema": v, "db_schema": get_settings().db_schema or "public"}


@app.get("/api/metrics", tags=["ops"])
def metrics():
    """Request counts by route and status class, and mean latency (per process)."""
    counts = dict(METRICS)
    mean = {}
    for key, total in LATENCY_MS.items():
        n = sum(v for k, v in counts.items() if k.startswith(key + " "))
        mean[key] = round(total / n, 1) if n else 0
    return {"uptime_s": round(time.time() - STARTED), "requests": counts, "mean_ms": mean}
