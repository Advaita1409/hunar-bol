import json

from fastapi import APIRouter, Body, Depends, HTTPException

from app.db import connect, now_iso
from app.deps import device_id
from app.schemas import UUID_RE

import re

router = APIRouter(prefix="/api/avatars", tags=["avatars"])

ID = re.compile(UUID_RE)
MAX_BYTES = 8_000  # an avatar is a small description; thumbnails stay on the phone


def _clean(cfg: dict) -> dict:
    cfg = {k: v for k, v in cfg.items() if k != "thumbnail"}
    if not isinstance(cfg.get("id"), str) or not ID.match(cfg["id"]):
        raise HTTPException(status_code=422, detail="avatar needs a uuid id")
    if not isinstance(cfg.get("profession"), str) or not cfg["profession"]:
        raise HTTPException(status_code=422, detail="avatar needs a profession")
    if len(json.dumps(cfg)) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="avatar too large")
    return cfg


@router.get("")
def list_avatars(dev: str = Depends(device_id)):
    """The worker's avatars (newest first) and which one is theirs."""
    with connect() as c:
        rows = c.execute("SELECT config, is_active FROM avatars WHERE device_id = ? ORDER BY updated_at DESC", (dev,)).fetchall()
    items = [json.loads(r["config"]) for r in rows]
    active = next((json.loads(r["config"])["id"] for r in rows if r["is_active"]), None)
    return {"avatars": items, "active": active}


@router.put("/{aid}")
def save_avatar(aid: str, cfg: dict = Body(...), active: bool = False, dev: str = Depends(device_id)):
    cfg = _clean({**cfg, "id": aid})
    with connect() as c:
        row = c.execute("SELECT device_id FROM avatars WHERE id = ?", (aid,)).fetchone()
        if row and row["device_id"] != dev:
            raise HTTPException(status_code=409, detail="id already used")
        if active:
            c.execute("UPDATE avatars SET is_active = 0 WHERE device_id = ?", (dev,))
        c.execute(
            "INSERT INTO avatars (id, device_id, config, is_active, updated_at) VALUES (?,?,?,?,?) "
            "ON CONFLICT(id) DO UPDATE SET config = excluded.config, updated_at = excluded.updated_at, "
            "is_active = CASE WHEN ? = 1 THEN 1 ELSE avatars.is_active END",
            (aid, dev, json.dumps(cfg), int(active), now_iso(), int(active)),
        )
    return cfg


@router.post("/{aid}/active", status_code=204)
def make_active(aid: str, dev: str = Depends(device_id)):
    with connect() as c:
        if not c.execute("SELECT 1 FROM avatars WHERE id = ? AND device_id = ?", (aid, dev)).fetchone():
            raise HTTPException(status_code=404, detail="avatar not found")
        c.execute("UPDATE avatars SET is_active = CASE WHEN id = ? THEN 1 ELSE 0 END WHERE device_id = ?", (aid, dev))


@router.delete("/{aid}", status_code=204)
def delete_avatar(aid: str, dev: str = Depends(device_id)):
    with connect() as c:
        c.execute("DELETE FROM avatars WHERE id = ? AND device_id = ?", (aid, dev))
