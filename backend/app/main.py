from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI

from app.db import connect, init_db
from app.deps import device_id
from app.routers import avatars, complaints, entries, payments, profile, summary, voice


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(title="Hunar Bol API", version="0.1.0", lifespan=lifespan)

for r in (entries.router, payments.router, summary.router, profile.router, complaints.router, avatars.router, voice.router):
    app.include_router(r)


@app.delete("/api/data", status_code=204, tags=["data"])
def delete_all(dev: str = Depends(device_id)):
    """Deletes every workday, payment and the profile for this device ("Delete all data" in Settings)."""
    with connect() as c:
        for table in ("entries", "payments", "profiles", "complaints", "avatars"):
            c.execute(f"DELETE FROM {table} WHERE device_id = ?", (dev,))


@app.get("/api/health")
def health():
    return {"ok": True}
