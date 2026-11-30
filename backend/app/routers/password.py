"""Username + password accounts: sign up, sign in. Passwords are scrypt-hashed with a per-user salt;
5 wrong passwords in 15 minutes lock the username. One account can hold both roles."""
import re
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Header, HTTPException, Request, Response
from pydantic import BaseModel, Field, field_validator

from app.db import connect, now_iso
from app.routers.auth import LOCK_MIN, MAX_FAILS, _claim_device, _ensure_profile, _limit, _start_session, me_payload
from app.security import hash_pin, verify_pin
from app.services.records import audit, event

router = APIRouter(prefix="/api/auth", tags=["auth"])
USER_RE = re.compile(r"^[a-z0-9_.]{3,30}$")


def _username(v: str) -> str:
    v = v.strip().lower()
    if not USER_RE.match(v):
        raise ValueError("username: 3–30 letters, numbers, dot or underscore")
    return v


class SignUp(BaseModel):
    username: str
    password: str = Field(min_length=8, max_length=128)
    name: str = Field(default="", max_length=60)
    role: str = Field(default="provider", pattern=r"^(seeker|provider)$")
    language: str = Field(default="hi", max_length=10)

    @field_validator("username")
    @classmethod
    def _u(cls, v: str) -> str:
        return _username(v)


class SignIn(BaseModel):
    username: str
    password: str = Field(min_length=1, max_length=128)

    @field_validator("username")
    @classmethod
    def _u(cls, v: str) -> str:
        return v.strip().lower()


@router.post("/signup", status_code=201)
def signup(body: SignUp, request: Request, response: Response, x_device_id: str | None = Header(default=None)):
    ip = _limit(request)
    with connect() as c:
        if c.execute("SELECT 1 FROM users WHERE username = ?", (body.username,)).fetchone():
            raise HTTPException(status_code=409, detail="this username is taken, try another")
        uid = str(uuid.uuid4())
        h, salt = hash_pin(body.password)
        c.execute(
            "INSERT INTO users (id, phone, username, pw_hash, pw_salt, pin_hash, pin_salt, display_name, language, active_role, created_at, updated_at) "
            "VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
            (uid, f"user:{body.username}", body.username, h, salt, "", "", body.name.strip(), body.language, body.role, now_iso(), now_iso()),
        )
        _ensure_profile(c, uid, body.role, body.name.strip())
        tok = _start_session(c, uid, request, response)
        _claim_device(c, uid, x_device_id)
        audit(c, uid, "register_password", "user", uid, {"role": body.role}, ip)
        event(c, "signup", uid, props={"role": body.role, "method": "password"})
        return {**me_payload(c, uid), "token": tok}


@router.post("/signin")
def signin(body: SignIn, request: Request, response: Response, x_device_id: str | None = Header(default=None)):
    ip = _limit(request)
    key = f"user:{body.username}"
    since = (datetime.now(timezone.utc) - timedelta(minutes=LOCK_MIN)).strftime("%Y-%m-%dT%H:%M:%SZ")
    with connect() as c:
        fails = c.execute("SELECT COUNT(*) AS n FROM login_attempts WHERE phone = ? AND success = 0 AND created_at > ?", (key, since)).fetchone()["n"]
        if fails >= MAX_FAILS:
            raise HTTPException(status_code=429, detail="too many wrong passwords, try again in 15 minutes")
        u = c.execute("SELECT id, pw_hash, pw_salt, status FROM users WHERE username = ?", (body.username,)).fetchone()
        ok = bool(u) and bool(u["pw_hash"]) and u["status"] == "active" and verify_pin(body.password, u["pw_hash"], u["pw_salt"])
        c.execute("INSERT INTO login_attempts (id, phone, ip, success, created_at) VALUES (?,?,?,?,?)", (str(uuid.uuid4()), key, ip, 1 if ok else 0, now_iso()))
        if not ok:
            c.commit()
            raise HTTPException(status_code=401, detail="wrong username or password")
        tok = _start_session(c, u["id"], request, response)
        _claim_device(c, u["id"], x_device_id)
        audit(c, u["id"], "login_password", "user", u["id"], {}, ip)
        event(c, "login", u["id"], props={"method": "password"})
        return {**me_payload(c, u["id"]), "token": tok}
