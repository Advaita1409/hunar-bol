"""Phone + PIN accounts with two personas (seeker, provider), server sessions and persona switch."""
import re
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response
from pydantic import BaseModel, Field, field_validator

from app.config import get_settings
from app.db import connect, now_iso
from app.deps import COOKIE, client_ip, current_user
from app.security import auth_limiter, hash_pin, new_token, token_hash, verify_pin
from app.services.records import audit, event

router = APIRouter(prefix="/api/auth", tags=["auth"])

SESSION_DAYS = 30
MAX_FAILS = 5  # per phone in LOCK_MIN minutes
LOCK_MIN = 15
PHONE_RE = re.compile(r"^[6-9]\d{9}$")
Role = str


def _phone(v: str) -> str:
    digits = re.sub(r"\D", "", v)[-10:]
    if not PHONE_RE.match(digits):
        raise ValueError("enter a 10-digit Indian mobile number")
    return digits


class Register(BaseModel):
    phone: str
    pin: str = Field(pattern=r"^\d{6}$")
    name: str = Field(default="", max_length=60)
    language: str = Field(default="hi", max_length=8)
    role: Role = Field(default="provider", pattern=r"^(seeker|provider)$")

    @field_validator("phone")
    @classmethod
    def _p(cls, v: str) -> str:
        return _phone(v)


class Login(BaseModel):
    phone: str
    pin: str = Field(pattern=r"^\d{6}$")

    @field_validator("phone")
    @classmethod
    def _p(cls, v: str) -> str:
        return _phone(v)


class ChangePin(BaseModel):
    pin: str | None = Field(default=None, pattern=r"^\d{6}$")  # not needed to set a first PIN
    new_pin: str = Field(pattern=r"^\d{6}$")


LANGS = {"hi", "hinglish", "en", "bn", "mr", "te", "ta", "gu", "kn", "ml"}


class LanguageIn(BaseModel):
    language: str = Field(pattern=r"^[a-z]{2,8}$")


class Switch(BaseModel):
    role: Role = Field(pattern=r"^(seeker|provider)$")


class SeekerProfile(BaseModel):
    name: str = Field(default="", max_length=60)
    city: str = Field(default="", max_length=60)
    area: str = Field(default="", max_length=80)
    address_note: str = Field(default="", max_length=200)


class ProviderProfile(BaseModel):
    name: str = Field(default="", max_length=60)
    trade: str = Field(default="", max_length=40)
    skills: str = Field(default="", max_length=200)
    areas: str = Field(default="", max_length=200)
    city: str = Field(default="", max_length=60)
    experience_years: int = Field(default=0, ge=0, le=60)
    daily_rate: int = Field(default=0, ge=0, le=100_000)
    languages: str = Field(default="", max_length=80)
    available: bool = True


def _limit(request: Request) -> str:
    ip = client_ip(request)
    if not auth_limiter.allow(ip or "anon"):
        raise HTTPException(status_code=429, detail="too many attempts, wait a minute")
    return ip


def _start_session(c, user_id: str, request: Request, response: Response) -> str:
    token, th = new_token()
    expires = (datetime.now(timezone.utc) + timedelta(days=SESSION_DAYS)).strftime("%Y-%m-%dT%H:%M:%SZ")
    c.execute(
        "INSERT INTO sessions (id, user_id, token_hash, user_agent, ip, created_at, expires_at) VALUES (?,?,?,?,?,?,?)",
        (str(uuid.uuid4()), user_id, th, request.headers.get("user-agent", "")[:200], client_ip(request), now_iso(), expires),
    )
    response.set_cookie(COOKIE, token, max_age=SESSION_DAYS * 86400, httponly=True, samesite="lax", secure=get_settings().cookie_secure, path="/")
    return token


def _claim_device(c, user_id: str, device: str | None) -> int:
    """Moves a guest's ledger (saved under the phone's device id) into the account on first sign-in."""
    if not device or device == "local" or device.startswith("u:"):
        return 0
    moved = 0
    for table in ("entries", "payments", "complaints", "avatars"):
        moved += c.execute(f"UPDATE {table} SET device_id = ? WHERE device_id = ?", (f"u:{user_id}", device)).rowcount or 0
    has = c.execute("SELECT 1 FROM profiles WHERE device_id = ?", (f"u:{user_id}",)).fetchone()
    if not has:
        c.execute("UPDATE profiles SET device_id = ? WHERE device_id = ?", (f"u:{user_id}", device))
    return moved


def me_payload(c, user_id: str) -> dict:
    u = c.execute("SELECT id, phone, username, display_name, language, active_role, pin_hash, pw_hash FROM users WHERE id = ?", (user_id,)).fetchone()
    s = c.execute("SELECT name, city, area, address_note FROM seeker_profiles WHERE user_id = ?", (user_id,)).fetchone()
    p = c.execute(
        "SELECT name, trade, skills, areas, city, experience_years, daily_rate, languages, available, rating_sum, rating_count, jobs_done "
        "FROM provider_profiles WHERE user_id = ?",
        (user_id,),
    ).fetchone()
    prov = dict(p) if p else None
    if prov:
        prov["available"] = bool(prov["available"])
        prov["rating"] = round(prov["rating_sum"] / prov["rating_count"], 1) if prov["rating_count"] else None
    return {
        "user": {"id": u["id"], "phone": u["phone"], "name": u["display_name"], "language": u["language"], "active_role": u["active_role"], "has_pin": bool(u["pin_hash"]), "username": u["username"], "has_password": bool(u["pw_hash"])},
        "profiles": {"seeker": dict(s) if s else None, "provider": prov},
    }


def _ensure_profile(c, user_id: str, role: str, name: str = "") -> None:
    table = "seeker_profiles" if role == "seeker" else "provider_profiles"
    if not c.execute(f"SELECT 1 FROM {table} WHERE user_id = ?", (user_id,)).fetchone():
        c.execute(f"INSERT INTO {table} (user_id, name, created_at, updated_at) VALUES (?,?,?,?)", (user_id, name, now_iso(), now_iso()))


@router.post("/register", status_code=201)
def register(body: Register, request: Request, response: Response, x_device_id: str | None = Header(default=None)):
    ip = _limit(request)
    with connect() as c:
        if c.execute("SELECT 1 FROM users WHERE phone = ?", (body.phone,)).fetchone():
            raise HTTPException(status_code=409, detail="this number already has an account, please log in")
        uid = str(uuid.uuid4())
        h, salt = hash_pin(body.pin)
        c.execute(
            "INSERT INTO users (id, phone, pin_hash, pin_salt, display_name, language, active_role, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)",
            (uid, body.phone, h, salt, body.name.strip(), body.language, body.role, now_iso(), now_iso()),
        )
        _ensure_profile(c, uid, body.role, body.name.strip())
        token = _start_session(c, uid, request, response)
        claimed = _claim_device(c, uid, x_device_id)
        audit(c, uid, "register", "user", uid, {"role": body.role}, ip)
        event(c, "signup", uid, props={"role": body.role, "claimed": claimed})
        return {**me_payload(c, uid), "token": token}


@router.post("/login")
def login(body: Login, request: Request, response: Response, x_device_id: str | None = Header(default=None)):
    ip = _limit(request)
    since = (datetime.now(timezone.utc) - timedelta(minutes=LOCK_MIN)).strftime("%Y-%m-%dT%H:%M:%SZ")
    with connect() as c:
        fails = c.execute(
            "SELECT COUNT(*) AS n FROM login_attempts WHERE phone = ? AND success = 0 AND created_at > ?", (body.phone, since)
        ).fetchone()["n"]
        if fails >= MAX_FAILS:
            raise HTTPException(status_code=429, detail=f"too many wrong PINs, try again in {LOCK_MIN} minutes")
        u = c.execute("SELECT id, pin_hash, pin_salt, status FROM users WHERE phone = ?", (body.phone,)).fetchone()
        ok = bool(u) and bool(u["pin_hash"]) and verify_pin(body.pin, u["pin_hash"], u["pin_salt"]) and u["status"] == "active"
        c.execute(
            "INSERT INTO login_attempts (id, phone, ip, success, created_at) VALUES (?,?,?,?,?)",
            (str(uuid.uuid4()), body.phone, ip, 1 if ok else 0, now_iso()),
        )
        if not ok:
            audit(c, u["id"] if u else None, "login_failed", "user", u["id"] if u else "", {}, ip)
            # Commit the failed attempt so the lockout counts it, then refuse.
            c.commit()
            raise HTTPException(status_code=401, detail="wrong number or PIN")
        token = _start_session(c, u["id"], request, response)
        _claim_device(c, u["id"], x_device_id)
        audit(c, u["id"], "login", "user", u["id"], {}, ip)
        event(c, "login", u["id"])
        return {**me_payload(c, u["id"]), "token": token}


@router.post("/logout", status_code=204)
def logout(request: Request, response: Response, user: dict = Depends(current_user)):
    with connect() as c:
        c.execute("UPDATE sessions SET revoked_at = ? WHERE id = ?", (now_iso(), user["session_id"]))
        audit(c, user["id"], "logout", "user", user["id"], {}, client_ip(request))
    response.delete_cookie(COOKIE, path="/")


@router.get("/me")
def me(user: dict = Depends(current_user)):
    with connect() as c:
        return me_payload(c, user["id"])


@router.post("/switch")
def switch(body: Switch, request: Request, user: dict = Depends(current_user)):
    """Switches the active persona; creates the empty profile for it the first time."""
    with connect() as c:
        _ensure_profile(c, user["id"], body.role, user["display_name"])
        c.execute("UPDATE users SET active_role = ?, updated_at = ? WHERE id = ?", (body.role, now_iso(), user["id"]))
        audit(c, user["id"], "switch_role", "user", user["id"], {"to": body.role}, client_ip(request))
        event(c, "switch_role", user["id"], props={"to": body.role})
        return me_payload(c, user["id"])


@router.put("/language")
def set_language(body: LanguageIn, user: dict = Depends(current_user)):
    """The person's language for the whole app: screens, voice, AI replies. Restored on any phone."""
    if body.language not in LANGS:
        raise HTTPException(status_code=422, detail="unsupported language")
    with connect() as c:
        c.execute("UPDATE users SET language = ?, updated_at = ? WHERE id = ?", (body.language, now_iso(), user["id"]))
        return me_payload(c, user["id"])


@router.put("/profiles/seeker")
def put_seeker(body: SeekerProfile, user: dict = Depends(current_user)):
    with connect() as c:
        _ensure_profile(c, user["id"], "seeker")
        c.execute(
            "UPDATE seeker_profiles SET name=?, city=?, area=?, address_note=?, updated_at=? WHERE user_id=?",
            (body.name.strip(), body.city.strip(), body.area.strip(), body.address_note.strip(), now_iso(), user["id"]),
        )
        return me_payload(c, user["id"])


@router.put("/profiles/provider")
def put_provider(body: ProviderProfile, user: dict = Depends(current_user)):
    with connect() as c:
        _ensure_profile(c, user["id"], "provider")
        c.execute(
            "UPDATE provider_profiles SET name=?, trade=?, skills=?, areas=?, city=?, experience_years=?, daily_rate=?, languages=?, available=?, updated_at=? WHERE user_id=?",
            (
                body.name.strip(), body.trade.strip().lower(), body.skills.strip(), body.areas.strip(), body.city.strip(),
                body.experience_years, body.daily_rate, body.languages.strip(), 1 if body.available else 0, now_iso(), user["id"],
            ),
        )
        return me_payload(c, user["id"])


@router.post("/pin", status_code=204)
def change_pin(body: ChangePin, request: Request, user: dict = Depends(current_user)):
    """Change PIN with the current one. Every other session of this account is signed out."""
    with connect() as c:
        u = c.execute("SELECT pin_hash, pin_salt FROM users WHERE id = ?", (user["id"],)).fetchone()
        if u["pin_hash"] and (not body.pin or not verify_pin(body.pin, u["pin_hash"], u["pin_salt"])):
            raise HTTPException(status_code=401, detail="wrong PIN")
        h, salt = hash_pin(body.new_pin)
        c.execute("UPDATE users SET pin_hash=?, pin_salt=?, updated_at=? WHERE id=?", (h, salt, now_iso(), user["id"]))
        c.execute("UPDATE sessions SET revoked_at=? WHERE user_id=? AND id <> ? AND revoked_at IS NULL", (now_iso(), user["id"], user["session_id"]))
        audit(c, user["id"], "change_pin", "user", user["id"], {}, client_ip(request))
