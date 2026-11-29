import json

"""Ranks providers for a job. Transparent score so a worker can be told why they were matched."""


def _tokens(s: str) -> set[str]:
    return {w.strip().lower() for w in s.replace(";", ",").split(",") if w.strip()}


def score(job: dict, p: dict) -> dict:
    trade_ok = p["trade"] == job["trade"]
    area_tokens = _tokens(p.get("areas", "")) | ({p["city"].lower()} if p.get("city") else set())
    area_ok = bool(job.get("area")) and any(job["area"].lower() in a or a in job["area"].lower() for a in area_tokens)
    city_ok = bool(job.get("city")) and p.get("city", "").lower() == job["city"].lower()
    rating = p["rating_sum"] / p["rating_count"] if p["rating_count"] else 3.5
    s = (50 if trade_ok else 0) + (25 if area_ok else 10 if city_ok else 0) + rating * 4 + min(p["experience_years"], 10) + min(p["jobs_done"], 20) * 0.5
    if job.get("budget") and p.get("daily_rate"):
        s += 5 if p["daily_rate"] <= job["budget"] else -5
    reasons = [r for r, ok in (("trade", trade_ok), ("area", area_ok), ("city", city_ok and not area_ok)) if ok]
    return {"score": round(s, 1), "reasons": reasons}


def avatars_for(c, user_ids: list[str]) -> dict[str, dict]:
    """Each user's active avatar (the small JSON description; images are drawn on the phone)."""
    if not user_ids:
        return {}
    keys = [f"u:{u}" for u in user_ids]
    rows = c.execute(
        f"SELECT device_id, config FROM avatars WHERE is_active = 1 AND device_id IN ({','.join('?' * len(keys))})", keys
    ).fetchall()
    return {r["device_id"][2:]: json.loads(r["config"]) for r in rows}


def rank_providers(c, job: dict, limit: int = 10) -> list[dict]:
    rows = c.execute(
        "SELECT user_id, name, trade, skills, areas, city, experience_years, daily_rate, rating_sum, rating_count, jobs_done "
        "FROM provider_profiles WHERE trade = ? AND available = 1 AND user_id <> ? "
        "AND user_id NOT IN (SELECT blocked_id FROM blocks WHERE user_id = ? UNION SELECT user_id FROM blocks WHERE blocked_id = ?)",
        (job["trade"], job["seeker_id"], job["seeker_id"], job["seeker_id"]),
    ).fetchall()
    out = []
    for r in rows:
        p = dict(r)
        out.append({
            "provider_id": p["user_id"], "name": p["name"], "trade": p["trade"], "areas": p["areas"], "city": p["city"],
            "experience_years": p["experience_years"], "daily_rate": p["daily_rate"], "jobs_done": p["jobs_done"],
            "rating": round(p["rating_sum"] / p["rating_count"], 1) if p["rating_count"] else None,
            **score(job, p),
        })
    out.sort(key=lambda m: m["score"], reverse=True)
    out = out[:limit]
    av = avatars_for(c, [m["provider_id"] for m in out])
    for m in out:
        m["avatar"] = av.get(m["provider_id"])
    return out


def job_matches_provider(job: dict, p: dict) -> dict:
    return score(job, p)
