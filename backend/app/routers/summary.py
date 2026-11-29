from fastapi import APIRouter, Depends

from app.db import connect
from app.deps import device_id
from app.schemas import EmployerDue, Summary

router = APIRouter(prefix="/api/summary", tags=["summary"])


@router.get("", response_model=Summary)
def summary(dev: str = Depends(device_id), month: str | None = None):
    where, args = "device_id = ?", [dev]
    if month:
        where += " AND date LIKE ?"
        args.append(f"{month}-%")
    with connect() as c:
        rows = c.execute(
            f"SELECT employer, COUNT(*) AS days, SUM(amount) AS earned, SUM(paid) AS paid "
            f"FROM entries WHERE {where} GROUP BY employer ORDER BY SUM(amount) - SUM(paid) DESC, employer",
            args,
        ).fetchall()
        hours = c.execute(f"SELECT COALESCE(SUM(hours), 0) AS h FROM entries WHERE {where}", args).fetchone()["h"]
    emps = [EmployerDue(employer=r["employer"], days=r["days"], earned=r["earned"], paid=r["paid"], due=r["earned"] - r["paid"]) for r in rows]
    earned = sum(e.earned for e in emps)
    paid = sum(e.paid for e in emps)
    return Summary(days=sum(e.days for e in emps), hours=hours, earned=earned, paid=paid, due=earned - paid, employers=emps)
