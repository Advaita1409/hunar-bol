"""Jobs marketplace: seekers post, providers respond, seeker assigns, provider completes, seeker rates.

Status flow: open → assigned → done → closed (rated)   |   open/assigned → cancelled (by seeker)
On close the job is written into the provider's wage ledger (entries), unpaid until marked paid.
"""
import uuid
from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field

from app.db import connect, now_iso
from app.deps import client_ip, current_user
from app.services.matching import avatars_for, job_matches_provider, rank_providers
from app.services.nlu import understand_job
from app.services.records import audit, event, notify
from app.routers.safety import blocked_ids, is_blocked

router = APIRouter(prefix="/api/jobs", tags=["jobs"])

JOB_COLS = (
    "id, seeker_id, trade, title, description, area, city, budget, scheduled_for, status, "
    "assigned_provider_id, transcript, seeker_rating, seeker_review, paid_amount, created_at, updated_at"
)


class JobIn(BaseModel):
    trade: str | None = Field(default=None, max_length=40)
    title: str = Field(default="", max_length=120)
    description: str = Field(default="", max_length=1000)
    area: str = Field(default="", max_length=80)
    city: str = Field(default="", max_length=60)
    budget: int = Field(default=0, ge=0, le=1_000_000)
    scheduled_for: str = Field(default="", max_length=40)
    transcript: str = Field(default="", max_length=1000)


class RespondIn(BaseModel):
    status: str = Field(default="interested", pattern=r"^(interested|declined)$")
    note: str = Field(default="", max_length=300)


class AssignIn(BaseModel):
    provider_id: str


class RateIn(BaseModel):
    rating: int = Field(ge=1, le=5)
    review: str = Field(default="", max_length=500)


class MessageIn(BaseModel):
    body: str = Field(min_length=1, max_length=1000)
    provider_id: str | None = None  # the seeker says which provider's thread


def _job(c, jid: str) -> dict:
    r = c.execute(f"SELECT {JOB_COLS} FROM jobs WHERE id = ?", (jid,)).fetchone()
    if not r:
        raise HTTPException(status_code=404, detail="job not found")
    return dict(r)


def _provider(c, uid: str) -> dict:
    r = c.execute("SELECT * FROM provider_profiles WHERE user_id = ?", (uid,)).fetchone()
    if not r:
        raise HTTPException(status_code=403, detail="create your worker profile first")
    return dict(r)


def _when(v: str | None) -> str:
    today = date.today()
    return {"today": today, "tomorrow": today + timedelta(days=1), "day_after": today + timedelta(days=2)}.get(v or "", today).isoformat() if v else ""


@router.post("", status_code=201)
def create_job(body: JobIn, request: Request, user: dict = Depends(current_user)):
    """Post a job. Missing fields are filled from the spoken transcript when given."""
    parsed = understand_job(body.transcript or body.description or body.title) if (body.transcript or not body.trade) else {}
    trade = (body.trade or parsed.get("trade") or "").strip().lower()
    if not trade:
        raise HTTPException(status_code=422, detail="which trade is needed? (electrician, plumber, ...)")
    area = body.area.strip() or (parsed.get("area") or "")
    with connect() as c:
        if not c.execute("SELECT 1 FROM seeker_profiles WHERE user_id = ?", (user["id"],)).fetchone():
            c.execute("INSERT INTO seeker_profiles (user_id, name, created_at, updated_at) VALUES (?,?,?,?)", (user["id"], user["display_name"], now_iso(), now_iso()))
        jid = str(uuid.uuid4())
        job = {
            "id": jid, "seeker_id": user["id"], "trade": trade,
            "title": body.title.strip() or parsed.get("title") or trade.title(),
            "description": body.description.strip(), "area": area, "city": body.city.strip(),
            "budget": body.budget or parsed.get("budget") or 0,
            "scheduled_for": body.scheduled_for or _when(parsed.get("when")),
            "transcript": body.transcript,
        }
        c.execute(
            "INSERT INTO jobs (id, seeker_id, trade, title, description, area, city, budget, scheduled_for, transcript, created_at, updated_at) "
            "VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
            (jid, user["id"], trade, job["title"], job["description"], area, job["city"], job["budget"], job["scheduled_for"], job["transcript"], now_iso(), now_iso()),
        )
        matches = rank_providers(c, job, limit=5)
        for m in matches:
            notify(c, m["provider_id"], "job_match", f"New {trade} job{' in ' + area if area else ''}", job["title"], f"/jobs/{jid}")
        audit(c, user["id"], "create", "job", jid, {"trade": trade}, client_ip(request))
        event(c, "job_posted", user["id"], props={"trade": trade, "by_voice": bool(body.transcript), "matched": len(matches)})
        return {**_job(c, jid), "matches": matches}


@router.get("")
def list_jobs(
    user: dict = Depends(current_user),
    mine: bool = False,
    status: str | None = Query(default=None, pattern=r"^(open|assigned|done|closed|cancelled)$"),
    limit: int = Query(default=30, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
):
    """Seeker (mine=true): my posted jobs. Provider: open jobs in my trade, best match first, plus jobs assigned to me."""
    with connect() as c:
        if mine or user["active_role"] == "seeker":
            sql, args = f"SELECT {JOB_COLS} FROM jobs WHERE seeker_id = ?", [user["id"]]
            if status:
                sql += " AND status = ?"
                args.append(status)
            sql += " ORDER BY created_at DESC LIMIT ? OFFSET ?"
            rows = [dict(r) for r in c.execute(sql, [*args, limit, offset]).fetchall()]
            for j in rows:
                j["responses"] = c.execute("SELECT COUNT(*) AS n FROM job_responses WHERE job_id = ? AND status = 'interested'", (j["id"],)).fetchone()["n"]
            return {"jobs": rows}
        p = _provider(c, user["id"])
        open_rows = c.execute(
            f"SELECT {JOB_COLS} FROM jobs WHERE status = 'open' AND trade = ? ORDER BY created_at DESC LIMIT ? OFFSET ?",
            (p["trade"], limit, offset),
        ).fetchall()
        mine_rows = c.execute(
            f"SELECT {JOB_COLS} FROM jobs WHERE assigned_provider_id = ? ORDER BY updated_at DESC LIMIT 50", (user["id"],)
        ).fetchall()
        responded = {r["job_id"]: r["status"] for r in c.execute("SELECT job_id, status FROM job_responses WHERE provider_id = ?", (user["id"],)).fetchall()}
        hidden = blocked_ids(c, user["id"])
        feed = []
        for r in open_rows:
            j = dict(r)
            if responded.get(j["id"]) == "declined" or j["seeker_id"] in hidden:
                continue
            j.update(job_matches_provider(j, p))
            j["my_response"] = responded.get(j["id"])
            j["mine"] = j["seeker_id"] == user["id"]  # shown, but you can't take your own job
            feed.append(j)
        feed.sort(key=lambda j: j["score"], reverse=True)
        return {"jobs": feed, "assigned": [dict(r) for r in mine_rows]}


@router.get("/{jid}")
def get_job(jid: str, user: dict = Depends(current_user)):
    with connect() as c:
        j = _job(c, jid)
        out = dict(j)
        if j["seeker_id"] == user["id"]:
            out["responses"] = [
                dict(r)
                for r in c.execute(
                    "SELECT r.provider_id, r.status, r.note, r.created_at, p.name, p.trade, p.experience_years, p.daily_rate, p.rating_sum, p.rating_count, p.jobs_done "
                    "FROM job_responses r LEFT JOIN provider_profiles p ON p.user_id = r.provider_id WHERE r.job_id = ? ORDER BY r.created_at",
                    (jid,),
                ).fetchall()
            ]
            av = avatars_for(c, [r["provider_id"] for r in out["responses"]])
            for r in out["responses"]:
                r["avatar"] = av.get(r["provider_id"])
            responded = {r["provider_id"] for r in out["responses"]}
            out["matches"] = [m for m in rank_providers(c, j, limit=10) if m["provider_id"] not in responded] if j["status"] == "open" else []
            mine = c.execute("SELECT status FROM job_responses WHERE job_id = ? AND provider_id = ?", (jid, user["id"])).fetchone()
            out["my_response"] = mine["status"] if mine else None  # one account may hold both roles
        elif j["status"] == "open" or j["assigned_provider_id"] == user["id"]:
            r = c.execute("SELECT status FROM job_responses WHERE job_id = ? AND provider_id = ?", (jid, user["id"])).fetchone()
            out["my_response"] = r["status"] if r else None
            seeker = c.execute("SELECT name, area, city FROM seeker_profiles WHERE user_id = ?", (j["seeker_id"],)).fetchone()
            out["seeker"] = dict(seeker) if seeker else None
        else:
            raise HTTPException(status_code=404, detail="job not found")
        return out


@router.post("/{jid}/responses")
def respond(jid: str, body: RespondIn, request: Request, user: dict = Depends(current_user)):
    """Provider says yes ('haan') or no to an open job."""
    with connect() as c:
        _provider(c, user["id"])
        j = _job(c, jid)
        if j["status"] != "open":
            raise HTTPException(status_code=409, detail="job is no longer open")
        if is_blocked(c, user["id"], j["seeker_id"]):
            raise HTTPException(status_code=404, detail="job not found")
        c.execute(
            "INSERT INTO job_responses (id, job_id, provider_id, status, note, created_at) VALUES (?,?,?,?,?,?) "
            "ON CONFLICT (job_id, provider_id) DO UPDATE SET status = excluded.status, note = excluded.note",
            (str(uuid.uuid4()), jid, user["id"], body.status, body.note, now_iso()),
        )
        if body.status == "interested":
            notify(c, j["seeker_id"], "job_response", f"{user['display_name'] or 'A worker'} can do your job", j["title"], f"/jobs/{jid}")
            # The worker gets a confirmation too, so both sides see it in their inbox.
            notify(c, user["id"], "job_applied", "You said yes. The customer will contact you.", j["title"], f"/jobs/{jid}")
        audit(c, user["id"], f"respond_{body.status}", "job", jid, {}, client_ip(request))
        event(c, "job_response", user["id"], props={"status": body.status})
        return {"job_id": jid, "status": body.status}


def _seeker_job(c, jid: str, user: dict) -> dict:
    j = _job(c, jid)
    if j["seeker_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="only the person who posted this job can do that")
    return j


@router.post("/{jid}/assign")
def assign(jid: str, body: AssignIn, request: Request, user: dict = Depends(current_user)):
    with connect() as c:
        j = _seeker_job(c, jid, user)
        if j["status"] != "open":
            raise HTTPException(status_code=409, detail="job is not open")
        if not c.execute("SELECT 1 FROM provider_profiles WHERE user_id = ?", (body.provider_id,)).fetchone():
            raise HTTPException(status_code=404, detail="worker not found")
        if is_blocked(c, user["id"], body.provider_id):
            raise HTTPException(status_code=409, detail="you have blocked this worker")
        c.execute("UPDATE jobs SET status='assigned', assigned_provider_id=?, updated_at=? WHERE id=?", (body.provider_id, now_iso(), jid))
        notify(c, body.provider_id, "job_assigned", "You got the job", j["title"], f"/jobs/{jid}")
        audit(c, user["id"], "assign", "job", jid, {"provider_id": body.provider_id}, client_ip(request))
        event(c, "job_assigned", user["id"], props={"trade": j["trade"]})
        return _job(c, jid)


@router.post("/{jid}/complete")
def complete(jid: str, request: Request, user: dict = Depends(current_user)):
    """The assigned provider marks the work done; the seeker is asked to confirm and rate."""
    with connect() as c:
        j = _job(c, jid)
        if j["assigned_provider_id"] != user["id"]:
            raise HTTPException(status_code=403, detail="only the assigned worker can mark this done")
        if j["status"] != "assigned":
            raise HTTPException(status_code=409, detail="job is not in progress")
        c.execute("UPDATE jobs SET status='done', updated_at=? WHERE id=?", (now_iso(), jid))
        notify(c, j["seeker_id"], "job_done", "Work marked done: please confirm and rate", j["title"], f"/jobs/{jid}")
        audit(c, user["id"], "complete", "job", jid, {}, client_ip(request))
        event(c, "job_done", user["id"], props={"trade": j["trade"]})
        return _job(c, jid)


@router.post("/{jid}/rate")
def rate(jid: str, body: RateIn, request: Request, user: dict = Depends(current_user)):
    """Seeker confirms and rates. Closes the job and writes the wage into the worker's ledger."""
    with connect() as c:
        j = _seeker_job(c, jid, user)
        if j["status"] not in ("assigned", "done"):
            raise HTTPException(status_code=409, detail="job cannot be rated now")
        pid = j["assigned_provider_id"]
        c.execute("UPDATE jobs SET status='closed', seeker_rating=?, seeker_review=?, updated_at=? WHERE id=?", (body.rating, body.review, now_iso(), jid))
        c.execute(
            "UPDATE provider_profiles SET rating_sum = rating_sum + ?, rating_count = rating_count + 1, jobs_done = jobs_done + 1, updated_at = ? WHERE user_id = ?",
            (body.rating, now_iso(), pid),
        )
        if j["budget"] > 0 and not c.execute("SELECT 1 FROM entries WHERE job_id = ?", (jid,)).fetchone():
            seeker = c.execute("SELECT name FROM seeker_profiles WHERE user_id = ?", (user["id"],)).fetchone()
            c.execute(
                "INSERT INTO entries (id, device_id, date, employer, site, hours, amount, transcript, job_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
                (str(uuid.uuid4()), f"u:{pid}", (j["scheduled_for"] or date.today().isoformat())[:10], (seeker["name"] if seeker and seeker["name"] else user["display_name"] or "Customer")[:80], j["area"][:80], None, j["budget"], j["title"][:500], jid, now_iso()),
            )
        notify(c, pid, "job_rated", f"You got {body.rating}★", j["title"], f"/jobs/{jid}")
        audit(c, user["id"], "rate", "job", jid, {"rating": body.rating}, client_ip(request))
        event(c, "job_closed", user["id"], props={"rating": body.rating, "trade": j["trade"]})
        return _job(c, jid)


class PayIn(BaseModel):
    amount: int = Field(gt=0, le=1_000_000)


@router.post("/{jid}/pay")
def pay(jid: str, body: PayIn, request: Request, user: dict = Depends(current_user)):
    """The Job Provider records money paid for a finished job. It is written into the worker's wage
    record as a payment against this job, so both sides see the same balance."""
    with connect() as c:
        j = _seeker_job(c, jid, user)
        if j["status"] not in ("done", "closed") or not j["assigned_provider_id"]:
            raise HTTPException(status_code=409, detail="you can record payment once the work is done")
        pid = j["assigned_provider_id"]
        seeker = c.execute("SELECT name FROM seeker_profiles WHERE user_id = ?", (user["id"],)).fetchone()
        employer = ((seeker["name"] if seeker and seeker["name"] else "") or user["display_name"] or "Customer")[:80]
        c.execute(
            "INSERT INTO payments (id, device_id, date, employer, amount, created_at) VALUES (?,?,?,?,?,?)",
            (str(uuid.uuid4()), f"u:{pid}", date.today().isoformat(), employer, body.amount, now_iso()),
        )
        entry = c.execute("SELECT id, amount, paid FROM entries WHERE job_id = ?", (jid,)).fetchone()
        if entry:
            c.execute("UPDATE entries SET paid = ? WHERE id = ?", (min(entry["amount"], entry["paid"] + body.amount), entry["id"]))
        c.execute("UPDATE jobs SET paid_amount = paid_amount + ?, updated_at = ? WHERE id = ?", (body.amount, now_iso(), jid))
        notify(c, pid, "job_paid", f"₹{body.amount} received", j["title"], f"/jobs/{jid}")
        audit(c, user["id"], "pay", "job", jid, {"amount": body.amount}, client_ip(request))
        event(c, "job_paid", user["id"], props={"amount": body.amount})
        return _job(c, jid)


@router.post("/{jid}/cancel")
def cancel(jid: str, request: Request, user: dict = Depends(current_user)):
    with connect() as c:
        j = _seeker_job(c, jid, user)
        if j["status"] not in ("open", "assigned"):
            raise HTTPException(status_code=409, detail="job cannot be cancelled now")
        c.execute("UPDATE jobs SET status='cancelled', updated_at=? WHERE id=?", (now_iso(), jid))
        if j["assigned_provider_id"]:
            notify(c, j["assigned_provider_id"], "job_cancelled", "Job cancelled", j["title"], f"/jobs/{jid}")
        audit(c, user["id"], "cancel", "job", jid, {}, client_ip(request))
        return _job(c, jid)


# ---- conversations: one thread per (job, provider) ----

def _thread(c, jid: str, user: dict, provider_id: str | None) -> tuple[dict, str]:
    j = _job(c, jid)
    if j["seeker_id"] == user["id"]:
        pid = provider_id or j["assigned_provider_id"]
        if not pid:
            raise HTTPException(status_code=400, detail="which worker? pass provider_id")
        return j, pid
    # Providers may message about open jobs they can see, or jobs assigned to them.
    if j["status"] == "open" or j["assigned_provider_id"] == user["id"]:
        return j, user["id"]
    raise HTTPException(status_code=404, detail="job not found")


@router.get("/{jid}/messages")
def list_messages(jid: str, provider_id: str | None = None, since: str | None = None, user: dict = Depends(current_user)):
    with connect() as c:
        _, pid = _thread(c, jid, user, provider_id)
        sql, args = "SELECT id, sender_id, body, created_at FROM messages WHERE job_id = ? AND provider_id = ?", [jid, pid]
        if since:
            sql += " AND created_at > ?"
            args.append(since)
        rows = c.execute(sql + " ORDER BY created_at, id LIMIT 200", args).fetchall()
        return {"provider_id": pid, "messages": [{**dict(r), "mine": r["sender_id"] == user["id"]} for r in rows]}


@router.post("/{jid}/messages", status_code=201)
def send_message(jid: str, body: MessageIn, user: dict = Depends(current_user)):
    with connect() as c:
        j, pid = _thread(c, jid, user, body.provider_id)
        if is_blocked(c, j["seeker_id"], pid):
            raise HTTPException(status_code=403, detail="you can't message this person")
        mid = str(uuid.uuid4())
        c.execute("INSERT INTO messages (id, job_id, provider_id, sender_id, body, created_at) VALUES (?,?,?,?,?,?)", (mid, jid, pid, user["id"], body.body.strip(), now_iso()))
        other = pid if user["id"] == j["seeker_id"] else j["seeker_id"]
        notify(c, other, "message", f"Message from {user['display_name'] or 'someone'}", body.body.strip()[:120], f"/jobs/{jid}")
        event(c, "message_sent", user["id"])
        return {"id": mid, "sender_id": user["id"], "body": body.body.strip(), "mine": True}
