"""Optional LLM for understanding (OpenAI-compatible chat API: OpenAI, Azure OpenAI, or others).

Off unless AI_API_KEY is set. Returns the same shape as the rules parser.
"""
import json

import httpx

from app.config import get_settings

TRADES = "electrician, plumber, carpenter, painter, mason, mechanic, technician, cleaner, driver"
SYSTEM = (
    "You extract a household job request spoken in an Indian language or Hinglish. Reply with JSON only: "
    '{"trade": one of [' + TRADES + '] or null, "area": string or null, "when": "today"|"tomorrow"|"day_after"|null, '
    '"part_of_day": "morning"|"afternoon"|"evening"|null, "budget": integer rupees or null}. Do not guess missing fields.'
)


def enabled() -> bool:
    s = get_settings()
    return bool(s.gemini_api_key or s.ai_api_key)


def extract_job(text: str, lang: str, context: dict) -> dict:
    settings = get_settings()
    if settings.gemini_api_key:
        from app.services import gemini

        data = gemini.extract_json(settings, SYSTEM, json.dumps({"lang": lang, "known": context, "said": text}, ensure_ascii=False))
        out = {k: data.get(k) for k in ("trade", "area", "when", "part_of_day", "budget")}
        if out["trade"] not in TRADES.split(", "):
            out["trade"] = None
        return out
    base = settings.ai_base_url.rstrip("/")
    azure = bool(settings.ai_api_version)
    url = f"{base}/openai/deployments/{settings.ai_model}/chat/completions?api-version={settings.ai_api_version}" if azure else f"{base}/chat/completions"
    headers = {"api-key": settings.ai_api_key} if azure else {"Authorization": f"Bearer {settings.ai_api_key}"}
    payload = {
        "messages": [
            {"role": "system", "content": SYSTEM},
            {"role": "user", "content": json.dumps({"lang": lang, "known": context, "said": text}, ensure_ascii=False)},
        ],
        "temperature": 0,
        "response_format": {"type": "json_object"},
    }
    if not azure:
        payload["model"] = settings.ai_model
    r = httpx.post(url, headers=headers, json=payload, timeout=8)
    r.raise_for_status()
    data = json.loads(r.json()["choices"][0]["message"]["content"])
    return {k: data.get(k) for k in ("trade", "area", "when", "part_of_day", "budget")}
