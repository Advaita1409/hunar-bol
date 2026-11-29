"""Login by one-time code sent to the mobile number.

POST /api/auth/otp/request  {phone}                    → code sent (or shown, in demo mode)
POST /api/auth/otp/verify   {phone, code, pin?}         → signed in, or {status: "new_user", signup_token}
POST /api/auth/otp/complete {signup_token, name, role}  → account created and signed in

Codes: 6 digits, stored as SHA-256 with the phone, valid 5 minutes, 5 wrong tries, one new code per
30 seconds and 5 per hour per number. In demo mode (no SMS provider) the code is returned to the
screen; then an existing account that has a PIN must also give its PIN, so demo codes can't take
over someone else's account.
"""
import hashlib
import secrets
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Header, HTTPException, Request, Response
from pydantic import BaseModel, Field, field_validator

from app.db import connect, now_iso
from app.deps import client_ip
from app.routers.auth import _claim_device, _ensure_profile, _limit, _phone, _start_session, me_payload
from app.security import verify_pin
from app.services import sms
from app.services.records import audit, event

router = APIRouter(prefix="/api/auth/otp", tags=["auth"])

TTL_MIN = 5
MAX_TRIES = 5
RESEND_S = 30
PER_HOUR = 5


def _iso(dt: datetime) -> str:
    return dt.strftime("%Y-%m-%dT%H:%M:%SZ")


def _hash(phone: str, code: str) -> str:
    return hashlib.sha256(f"{phone}:{code}".encode()).hexdigest()


class PhoneIn(BaseModel):
    phone: str
    purpose: str = Field(default="login", pattern=r"^(login|delete)$")

    @field_validator("phone")
    @classmethod
    def _p(cls, v: str) -> str:
        return _phone(v)


class VerifyIn(PhoneIn):
    code: str = Field(pattern=r"^\d{6}$")
    pin: str | None = Field(default=None, pattern=r"^\d{6}$")


class CompleteIn(BaseModel):
    signup_token: str = Field(min_length=20, max_length=100)
    name: str = Field(default="", max_length=60)
    role: str = Field(default="provider", pattern=r"^(seeker|provider)$")
    language: str = Field(default="hi", max_length=10)


@router.post("/request")
def request_code(body: PhoneIn, request: Request):
    ip = _limit(request)
    now = datetime.now(timezone.utc)
    with connect() as c:
        recent = c.execute(
            "SELECT created_at FROM otp_codes WHERE phone = ? AND created_at > ? ORDER BY created_at DESC",
            (body.phone, _iso(now - timedelta(hours=1))),
        ).fetchall()
        if len(recent) >= PER_HOUR:
            raise HTTPException(status_code=429, detail="too many codes for this number, try again in an hour")
        if recent and recent[0]["created_at"] > _iso(now - timedelta(seconds=RESEND_S)):
            raise HTTPException(status_code=429, detail=f"wait {RESEND_S} seconds before asking for a new code")
        code = f"{secrets.randbelow(10**6):06d}"
        c.execute(
            "INSERT INTO otp_codes (id, phone, purpose, code_hash, expires_at, ip, created_at) VALUES (?,?,?,?,?,?,?)",
            (str(uuid.uuid4()), body.phone, body.purpose, _hash(body.phone, code), _iso(now + timedelta(minutes=TTL_MIN)), ip, now_iso()),
        )
        event(c, "otp_requested", props={"purpose": body.purpose, "demo": not sms.provider()})
    try:
        sent = sms.send_otp(body.phone, code)
    except Exception:
        raise HTTPException(status_code=502, detail="could not send the SMS, try again")
    out = {"sent": sent, "expires_in": TTL_MIN * 60, "resend_in": RESEND_S}
    if not sent:
        out["demo_code"] = code  # demo mode only: no SMS provider configured
    return out


def check_code(c, phone: str, code: str, purpose: str) -> dict:
    """Validates the latest unused code for this phone and purpose; consumes it on success."""
    row = c.execute(
        "SELECT id, code_hash, attempts, expires_at FROM otp_codes WHERE phone = ? AND purpose = ? AND consumed_at IS NULL "
        "ORDER BY created_at DESC LIMIT 1",
        (phone, purpose),
    ).fetchone()
    if not row or row["expires_at"] < now_iso():
        raise HTTPException(status_code=400, detail="code expired, ask for a new one")
    if row["attempts"] >= MAX_TRIES:
        raise HTTPException(status_code=429, detail="too many wrong codes, ask for a new one")
    if not secrets.compare_digest(row["code_hash"], _hash(phone, code)):
        c.execute("UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?", (row["id"],))
        c.commit()
        raise HTTPException(status_code=401, detail="wrong code")
    c.execute("UPDATE otp_codes SET consumed_at = ? WHERE id = ?", (now_iso(), row["id"]))
    return dict(row)


@router.post("/verify")
def verify(body: VerifyIn, request: Request, response: Response, x_device_id: str | None = Header(default=None)):
    ip = _limit(request)
    with connect() as c:
        u = c.execute("SELECT id, pin_hash, pin_salt, status FROM users WHERE phone = ?", (body.phone,)).fetchone()
        if u and u["status"] != "active":
            raise HTTPException(status_code=403, detail="this account is not active")
        # Demo mode can't prove the phone is yours, so an account with a PIN also needs the PIN.
        if u and u["pin_hash"] and not sms.provider():
            if not body.pin:
                raise HTTPException(status_code=401, detail="pin required")
            if not verify_pin(body.pin, u["pin_hash"], u["pin_salt"]):
                raise HTTPException(status_code=401, detail="wrong PIN")
        row = check_code(c, body.phone, body.code, "login")
        if not u:
            token = secrets.token_urlsafe(32)
            c.execute("UPDATE otp_codes SET signup_token_hash = ? WHERE id = ?", (hashlib.sha256(token.encode()).hexdigest(), row["id"]))
            return {"status": "new_user", "signup_token": token}
        tok = _start_session(c, u["id"], request, response)
        _claim_device(c, u["id"], x_device_id)
        audit(c, u["id"], "login_otp", "user", u["id"], {}, ip)
        event(c, "login", u["id"], props={"method": "otp"})
        return {"status": "signed_in", **me_payload(c, u["id"]), "token": tok}


@router.post("/complete", status_code=201)
def complete(body: CompleteIn, request: Request, response: Response, x_device_id: str | None = Header(default=None)):
    ip = _limit(request)
    th = hashlib.sha256(body.signup_token.encode()).hexdigest()
    with connect() as c:
        row = c.execute(
            "SELECT id, phone, consumed_at FROM otp_codes WHERE signup_token_hash = ?", (th,)
        ).fetchone()
        if not row or row["consumed_at"] < _iso(datetime.now(timezone.utc) - timedelta(minutes=15)):
            raise HTTPException(status_code=400, detail="sign-up expired, verify your number again")
        c.execute("UPDATE otp_codes SET signup_token_hash = NULL WHERE id = ?", (row["id"],))
        if c.execute("SELECT 1 FROM users WHERE phone = ?", (row["phone"],)).fetchone():
            raise HTTPException(status_code=409, detail="this number already has an account, please log in")
        uid = str(uuid.uuid4())
        c.execute(
            "INSERT INTO users (id, phone, pin_hash, pin_salt, display_name, language, active_role, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)",
            (uid, row["phone"], "", "", body.name.strip(), body.language, body.role, now_iso(), now_iso()),
        )
        _ensure_profile(c, uid, body.role, body.name.strip())
        tok = _start_session(c, uid, request, response)
        _claim_device(c, uid, x_device_id)
        audit(c, uid, "register_otp", "user", uid, {"role": body.role}, ip)
        event(c, "signup", uid, props={"role": body.role, "method": "otp"})
        return {**me_payload(c, uid), "token": tok}
