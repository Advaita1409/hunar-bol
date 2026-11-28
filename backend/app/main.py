from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.db import init_db
from app.routers import entries, payments, profile, summary, voice


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(title="Hunar Bol API", version="0.1.0", lifespan=lifespan)

for r in (entries.router, payments.router, summary.router, profile.router, voice.router):
    app.include_router(r)


@app.get("/api/health")
def health():
    return {"ok": True}
