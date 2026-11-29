import uuid

from fastapi import APIRouter, Depends, HTTPException, Query

from app.db import connect, now_iso
from app.deps import device_id
from app.schemas import Entry, EntryIn, EntryPatch

router = APIRouter(prefix="/api/entries", tags=["entries"])

COLS = "id, date, employer, site, hours, amount, paid, transcript"


def _row(r) -> Entry:
    return Entry(**dict(r))


@router.get("", response_model=list[Entry])
def list_entries(
    dev: str = Depends(device_id),
    employer: str | None = None,
    month: str | None = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
):
    sql = f"SELECT {COLS} FROM entries WHERE device_id = ?"
    args: list = [dev]
    if employer:
        sql += " AND employer = ?"
        args.append(employer)
    if month:
        sql += " AND date LIKE ?"
        args.append(f"{month}-%")
    sql += " ORDER BY date DESC, created_at DESC"
    with connect() as c:
        return [_row(r) for r in c.execute(sql, args)]


@router.post("", response_model=Entry, status_code=201)
def create_entry(body: EntryIn, dev: str = Depends(device_id)):
    eid = body.id or str(uuid.uuid4())
    with connect() as c:
        existing = c.execute("SELECT device_id FROM entries WHERE id = ?", (eid,)).fetchone()
        if existing:
            # A retried sync of the same workday: return it instead of saving it twice.
            if existing["device_id"] != dev:
                raise HTTPException(status_code=409, detail="id already used")
            return _row(c.execute(f"SELECT {COLS} FROM entries WHERE id = ?", (eid,)).fetchone())
        c.execute(
            "INSERT INTO entries (id, device_id, date, employer, site, hours, amount, transcript, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
            (eid, dev, body.date, body.employer, body.site, body.hours, body.amount, body.transcript, now_iso()),
        )
        return _row(c.execute(f"SELECT {COLS} FROM entries WHERE id = ?", (eid,)).fetchone())


def _get(c, eid: str, dev: str):
    r = c.execute(f"SELECT {COLS} FROM entries WHERE id = ? AND device_id = ?", (eid, dev)).fetchone()
    if not r:
        raise HTTPException(status_code=404, detail="entry not found")
    return r


@router.get("/{eid}", response_model=Entry)
def get_entry(eid: str, dev: str = Depends(device_id)):
    with connect() as c:
        return _row(_get(c, eid, dev))


@router.patch("/{eid}", response_model=Entry)
def update_entry(eid: str, body: EntryPatch, dev: str = Depends(device_id)):
    with connect() as c:
        cur = dict(_get(c, eid, dev))
        changes = body.model_dump(exclude_unset=True)
        if "employer" in changes and changes["employer"] is not None:
            changes["employer"] = changes["employer"].strip()
        cur.update({k: v for k, v in changes.items() if v is not None or k == "hours"})
        # Lowering the amount below what was already paid keeps the record consistent.
        cur["paid"] = min(cur["paid"], cur["amount"])
        c.execute(
            "UPDATE entries SET date=?, employer=?, site=?, hours=?, amount=?, paid=? WHERE id=? AND device_id=?",
            (cur["date"], cur["employer"], cur["site"], cur["hours"], cur["amount"], cur["paid"], eid, dev),
        )
        return _row(_get(c, eid, dev))


@router.delete("/{eid}", status_code=204)
def delete_entry(eid: str, dev: str = Depends(device_id)):
    with connect() as c:
        _get(c, eid, dev)
        c.execute("DELETE FROM entries WHERE id = ? AND device_id = ?", (eid, dev))
