import uuid

from fastapi import APIRouter, Depends, HTTPException

from app.db import connect, now_iso
from app.deps import device_id
from app.schemas import Complaint, ComplaintIn

router = APIRouter(prefix="/api/complaints", tags=["complaints"])

COLS = "id, employer, amount_due, days, channel, created_at"


@router.get("", response_model=list[Complaint])
def list_complaints(dev: str = Depends(device_id), employer: str | None = None):
    """Wage complaints this worker has made, newest first (a record of when each was filed)."""
    sql, args = f"SELECT {COLS} FROM complaints WHERE device_id = ?", [dev]
    if employer:
        sql += " AND employer = ?"
        args.append(employer)
    with connect() as c:
        return [Complaint(**dict(r)) for r in c.execute(sql + " ORDER BY created_at DESC", args)]


@router.post("", response_model=Complaint, status_code=201)
def record_complaint(body: ComplaintIn, dev: str = Depends(device_id)):
    cid = body.id or str(uuid.uuid4())
    with connect() as c:
        dup = c.execute(f"SELECT device_id, {COLS} FROM complaints WHERE id = ?", (cid,)).fetchone()
        if dup:
            if dup["device_id"] != dev:
                raise HTTPException(status_code=409, detail="id already used")
            return Complaint(**{k: dup[k] for k in Complaint.model_fields})
        c.execute(
            "INSERT INTO complaints (id, device_id, employer, amount_due, days, channel, created_at) VALUES (?,?,?,?,?,?,?)",
            (cid, dev, body.employer.strip(), body.amount_due, body.days, body.channel, now_iso()),
        )
        return Complaint(**dict(c.execute(f"SELECT {COLS} FROM complaints WHERE id = ?", (cid,)).fetchone()))
