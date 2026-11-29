import re
from datetime import datetime, timezone

from fastapi import Depends, Header, HTTPException, Request

from app.db import connect
from app.security import token_hash

DEVICE_RE = re.compile(r"^[A-Za-z0-9-]{1,64}$")
COOKIE = "hb_session"


def _token(request: Request, authorization: str | None) -> str | None:
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    return request.cookies.get(COOKIE)


def optional_user(request: Request, authorization: str | None = Header(default=None)) -> dict | None:
    """The signed-in user, or None for guests. Expired or revoked sessions count as signed out."""
    tok = _token(request, authorization)
    if not tok:
        return None
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    with connect() as c:
        row = c.execute(
            "SELECT u.id, u.phone, u.display_name, u.language, u.active_role, u.status, s.id AS session_id "
            "FROM sessions s JOIN users u ON u.id = s.user_id "
            "WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > ?",
            (token_hash(tok), now),
        ).fetchone()
    if not row or row["status"] != "active":
        return None
    return dict(row)


def current_user(user: dict | None = Depends(optional_user)) -> dict:
    if not user:
        raise HTTPException(status_code=401, detail="sign in required")
    return user


def device_id(x_device_id: str = Header(default="local"), user: dict | None = Depends(optional_user)) -> str:
    """Owner key for ledger rows: the signed-in user, else the phone's random id (guest mode)."""
    if user:
        return f"u:{user['id']}"
    if not DEVICE_RE.match(x_device_id):
        raise HTTPException(status_code=400, detail="invalid X-Device-Id")
    return x_device_id


def client_ip(request: Request) -> str:
    """Caller's IP. Behind Railway/Vercel, uvicorn --proxy-headers has already resolved
    X-Forwarded-For into request.client, so a client cannot spoof it to dodge rate limits."""
    return (request.client.host if request.client else "")[:64]
