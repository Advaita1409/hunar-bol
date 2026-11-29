import uuid

from fastapi import APIRouter, Depends, HTTPException

from app.db import connect, now_iso
from app.deps import device_id
from app.schemas import Payment, PaymentIn, PaymentResult

router = APIRouter(prefix="/api/payments", tags=["payments"])


@router.get("", response_model=list[Payment])
def list_payments(dev: str = Depends(device_id), employer: str | None = None):
    sql = "SELECT id, date, employer, amount FROM payments WHERE device_id = ?"
    args: list = [dev]
    if employer:
        sql += " AND employer = ?"
        args.append(employer)
    with connect() as c:
        return [Payment(**dict(r)) for r in c.execute(sql + " ORDER BY date DESC, created_at DESC", args)]


@router.post("", response_model=PaymentResult, status_code=201)
def record_payment(body: PaymentIn, dev: str = Depends(device_id)):
    """Records money received and sets it against that employer's oldest unpaid days first."""
    pid = body.id or str(uuid.uuid4())
    left = body.amount
    with connect() as c:
        dup = c.execute("SELECT device_id, date, employer, amount FROM payments WHERE id = ?", (pid,)).fetchone()
        if dup:
            # Retried sync: the payment was already applied once, so do not apply it again.
            if dup["device_id"] != dev:
                raise HTTPException(status_code=409, detail="id already used")
            return PaymentResult(payment=Payment(id=pid, date=dup["date"], employer=dup["employer"], amount=dup["amount"]), applied=0, unapplied=0)
        rows = c.execute(
            "SELECT id, amount, paid FROM entries WHERE device_id = ? AND employer = ? AND paid < amount "
            "ORDER BY date ASC, created_at ASC",
            (dev, body.employer),
        ).fetchall()
        for r in rows:
            if left <= 0:
                break
            take = min(r["amount"] - r["paid"], left)
            c.execute("UPDATE entries SET paid = paid + ? WHERE id = ?", (take, r["id"]))
            left -= take
        c.execute(
            "INSERT INTO payments (id, device_id, date, employer, amount, created_at) VALUES (?,?,?,?,?,?)",
            (pid, dev, body.date, body.employer, body.amount, now_iso()),
        )
    return PaymentResult(
        payment=Payment(id=pid, date=body.date, employer=body.employer, amount=body.amount),
        applied=body.amount - left,
        unapplied=left,
    )
