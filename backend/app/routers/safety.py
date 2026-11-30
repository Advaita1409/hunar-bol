"""Block and report users, and delete one's own account."""
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field

from app.db import Conn, connect, now_iso
from app.deps import COOKIE, client_ip, current_user
from app.security import verify_pin
from app.services.records import audit, event

router = APIRouter(prefix="/api", tags=["safety"])


def is_blocked(c: Conn, a: str, b: str) -> bool:
    """True if either user has blocked the other."""
    return bool(
        c.execute(
            "SELECT 1 FROM blocks WHERE (user_id = ? AND blocked_id = ?) OR (user_id = ? AND blocked_id = ?)", (a, b, b, a)
        ).fetchone()
    )


def blocked_ids(c: Conn, user_id: str) -> set[str]:
    rows = c.execute("SELECT blocked_id AS x FROM blocks WHERE user_id = ? UNION SELECT user_id AS x FROM blocks WHERE blocked_id = ?", (user_id, user_id)).fetchall()
    return {r["x"] for r in rows}


def _exists(c: Conn, uid: str) -> None:
    if not c.execute("SELECT 1 FROM users WHERE id = ? AND status = 'active'", (uid,)).fetchone():
        raise HTTPException(status_code=404, detail="user not found")


@router.post("/users/{uid}/block", status_code=204)
def block(uid: str, request: Request, user: dict = Depends(current_user)):
    if uid == user["id"]:
        raise HTTPException(status_code=400, detail="you cannot block yourself")
    with connect() as c:
        _exists(c, uid)
        c.execute("INSERT INTO blocks (user_id, blocked_id, created_at) VALUES (?,?,?) ON CONFLICT (user_id, blocked_id) DO NOTHING", (user["id"], uid, now_iso()))
        audit(c, user["id"], "block", "user", uid, {}, client_ip(request))


@router.delete("/users/{uid}/block", status_code=204)
def unblock(uid: str, request: Request, user: dict = Depends(current_user)):
    with connect() as c:
        c.execute("DELETE FROM blocks WHERE user_id = ? AND blocked_id = ?", (user["id"], uid))
        audit(c, user["id"], "unblock", "user", uid, {}, client_ip(request))


class ReportIn(BaseModel):
    reason: str = Field(pattern=r"^(no_show|fraud|abuse|unsafe|unpaid|other)$")
    note: str = Field(default="", max_length=500)
    job_id: str | None = None
    block: bool = True


@router.post("/users/{uid}/report", status_code=201)
def report(uid: str, body: ReportIn, request: Request, user: dict = Depends(current_user)):
    """Report someone (and block them by default). Reviewed by admins; repeated reports pause the account later."""
    if uid == user["id"]:
        raise HTTPException(status_code=400, detail="you cannot report yourself")
    with connect() as c:
        _exists(c, uid)
        rid = str(uuid.uuid4())
        c.execute(
            "INSERT INTO reports (id, reporter_id, reported_id, job_id, reason, note, created_at) VALUES (?,?,?,?,?,?,?)",
            (rid, user["id"], uid, body.job_id, body.reason, body.note.strip(), now_iso()),
        )
        if body.block:
            c.execute("INSERT INTO blocks (user_id, blocked_id, created_at) VALUES (?,?,?) ON CONFLICT (user_id, blocked_id) DO NOTHING", (user["id"], uid, now_iso()))
        audit(c, user["id"], "report", "user", uid, {"reason": body.reason, "job_id": body.job_id}, client_ip(request))
        event(c, "user_reported", user["id"], props={"reason": body.reason})
        return {"id": rid}


class DeleteIn(BaseModel):
    pin: str | None = Field(default=None, pattern=r"^\d{6}$")
    code: str | None = Field(default=None, pattern=r"^\d{6}$")  # for accounts without a PIN (OTP sign-up)
    password: str | None = Field(default=None, max_length=128)  # for username + password accounts


@router.post("/auth/delete-account", status_code=204)
def delete_account(body: DeleteIn, request: Request, response: Response, user: dict = Depends(current_user)):
    """Deletes the account and everything only this person owns (wage record, profiles, avatars,
    notifications). Open jobs they posted are cancelled; their chat messages are blanked for the other
    side. The phone number is freed. Needs the PIN again so a borrowed phone can't do it."""
    uid, owner = user["id"], f"u:{user['id']}"
    with connect() as c:
        u = c.execute("SELECT phone, pin_hash, pin_salt, pw_hash, pw_salt FROM users WHERE id = ?", (uid,)).fetchone()
        if u["pw_hash"]:
            if not body.password or not verify_pin(body.password, u["pw_hash"], u["pw_salt"]):
                raise HTTPException(status_code=401, detail="wrong password")
        elif u["pin_hash"]:
            if not body.pin or not verify_pin(body.pin, u["pin_hash"], u["pin_salt"]):
                raise HTTPException(status_code=401, detail="wrong PIN")
        else:
            from app.routers.otp import check_code

            if not body.code:
                raise HTTPException(status_code=401, detail="code required")
            check_code(c, u["phone"], body.code, "delete")
        for table in ("entries", "payments", "profiles", "complaints", "avatars"):
            c.execute(f"DELETE FROM {table} WHERE device_id = ?", (owner,))
        for table in ("seeker_profiles", "provider_profiles", "notifications", "sessions"):
            c.execute(f"DELETE FROM {table} WHERE user_id = ?", (uid,))
        c.execute("DELETE FROM job_responses WHERE provider_id = ?", (uid,))
        c.execute("DELETE FROM blocks WHERE user_id = ? OR blocked_id = ?", (uid, uid))
        c.execute("UPDATE jobs SET status = 'cancelled', updated_at = ? WHERE seeker_id = ? AND status IN ('open', 'assigned')", (now_iso(), uid))
        c.execute("UPDATE jobs SET status = 'open', assigned_provider_id = NULL, updated_at = ? WHERE assigned_provider_id = ? AND status = 'assigned'", (now_iso(), uid))
        c.execute("UPDATE messages SET body = '' WHERE sender_id = ?", (uid,))
        # Keep the row (ids in jobs/audit stay valid) but remove every personal field.
        c.execute(
            "UPDATE users SET phone = ?, username = NULL, display_name = '', pin_hash = '', pin_salt = '', pw_hash = '', pw_salt = '', status = 'blocked', updated_at = ? WHERE id = ?",
            (f"deleted:{uid}", now_iso(), uid),
        )
        audit(c, uid, "delete_account", "user", uid, {}, client_ip(request))
    response.delete_cookie(COOKIE, path="/")
