"""Notifications inbox, analytics summary and the AI understanding gateway."""
import logging
import os

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.config import get_settings
from app.db import connect, now_iso
from app.deps import current_user, optional_user
from app.services import llm
from app.services.nlu import next_question, understand_job
from app.services.records import event

log = logging.getLogger("hunarbol")
router = APIRouter(prefix="/api", tags=["inbox"])


@router.get("/notifications")
def notifications(unread: bool = False, user: dict = Depends(current_user)):
    with connect() as c:
        sql = "SELECT id, kind, title, body, link, read_at, created_at FROM notifications WHERE user_id = ?"
        if unread:
            sql += " AND read_at IS NULL"
        rows = [dict(r) for r in c.execute(sql + " ORDER BY created_at DESC LIMIT 100", (user["id"],)).fetchall()]
        n = c.execute("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL", (user["id"],)).fetchone()["n"]
        return {"unread": n, "items": rows}


@router.post("/notifications/read", status_code=204)
def mark_read(user: dict = Depends(current_user)):
    with connect() as c:
        c.execute("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL", (now_iso(), user["id"]))


class EventIn(BaseModel):
    name: str = Field(pattern=r"^[a-z_]{2,40}$")
    props: dict = Field(default_factory=dict)


@router.post("/events", status_code=202)
def track(body: EventIn, user: dict | None = Depends(optional_user)):
    """Client product events (screen views, voice used, ...). No personal data in props."""
    with connect() as c:
        event(c, body.name, user["id"] if user else None, props={k: v for k, v in list(body.props.items())[:10] if isinstance(v, (str, int, float, bool))})


@router.get("/analytics/summary")
def analytics(user: dict = Depends(current_user)):
    """Funnel counts for the team dashboard (signups → jobs → responses → closed). Admins only."""
    admins = {p.strip()[-10:] for p in os.getenv("ADMIN_PHONES", "").split(",") if p.strip()}
    if user["phone"] not in admins:
        raise HTTPException(status_code=403, detail="admins only")
    with connect() as c:
        rows = c.execute("SELECT name, COUNT(*) AS n FROM events GROUP BY name ORDER BY n DESC").fetchall()
        jobs = c.execute("SELECT status, COUNT(*) AS n FROM jobs GROUP BY status").fetchall()
        return {"events": {r["name"]: r["n"] for r in rows}, "jobs": {r["status"]: r["n"] for r in jobs}}


class UnderstandIn(BaseModel):
    text: str = Field(min_length=1, max_length=1000)
    lang: str = Field(default="hi", max_length=10)
    intent: str = Field(default="post_job", pattern=r"^(post_job)$")
    context: dict = Field(default_factory=dict)  # fields already known from earlier turns


@router.post("/ai/understand")
def understand(body: UnderstandIn, user: dict | None = Depends(optional_user)):
    """Turns one spoken turn into job fields + the next clarifying question.

    Uses the configured LLM when AI_API_KEY is set; otherwise (and on any LLM error) the rules
    parser. Earlier answers in `context` are kept, so the conversation fills the form step by step.
    """
    parsed, engine = None, "rules"
    # Fast path: if the built-in rules already understood everything (typical Hindi/Hinglish/English
    # requests), answer instantly; the AI is used only when something is missing or for other languages.
    quick = understand_job(body.text)
    for k in ("trade", "area", "when", "budget", "part_of_day"):
        if not quick.get(k) and body.context.get(k):
            quick[k] = body.context[k]
    if all(quick.get(f) for f in ("trade", "area", "when")):
        parsed = quick
    if parsed is None and llm.enabled():
        try:
            parsed = llm.extract_job(body.text, body.lang, body.context)
            engine = "llm"
        except Exception as e:  # never fail the user because a provider is down
            log.warning("llm_fallback", extra={"error": str(e)[:200]})
    if parsed is None:
        parsed = understand_job(body.text)
    for k in ("trade", "area", "when", "budget", "part_of_day"):
        if not parsed.get(k) and body.context.get(k):
            parsed[k] = body.context[k]
    parsed["missing"] = [f for f in ("trade", "area", "when") if not parsed.get(f)]
    parsed["title"] = f"{(parsed.get('trade') or 'Kaam').title()}{' in ' + parsed['area'] if parsed.get('area') else ''}"
    with connect() as c:
        event(c, "ai_understand", user["id"] if user else None, props={"engine": engine, "complete": not parsed["missing"]})
    return {"fields": parsed, "question": next_question(parsed, body.lang), "complete": not parsed["missing"], "engine": engine}


class NormalizeIn(BaseModel):
    text: str = Field(min_length=1, max_length=500)
    lang: str = Field(default="hi", max_length=10)


NORMALIZE = (
    "You convert what an Indian worker or customer said, in any Indian language, into one short Hinglish sentence "
    "(Hindi in Latin letters, the way people type on WhatsApp) for a simple parser. Keep names and places as they are, "
    "write numbers as digits, keep 'rupaye' for money, 'ghante' for hours, 'diye' for paid, 'kitna baaki' for dues, "
    "'chahiye' for needs. Do not answer the question, only rewrite it. Output only the sentence."
)


@router.post("/ai/normalize")
def normalize(body: NormalizeIn, user: dict | None = Depends(optional_user)):
    """Lets the on-phone assistant understand every app language: rewrites the sentence into Hinglish.
    Without a key (or on error) the text comes back unchanged, so nothing breaks."""
    s = get_settings()
    if not llm.enabled() or not s.gemini_api_key:
        return {"text": body.text, "engine": "none"}
    try:
        from app.services import gemini

        out = gemini.rewrite(s, NORMALIZE, body.text).strip().strip('"')
        return {"text": out or body.text, "engine": "gemini"}
    except Exception as e:
        log.warning("normalize_fallback", extra={"error": str(e)[:200]})
        return {"text": body.text, "engine": "none"}
