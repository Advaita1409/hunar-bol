H = {"X-Device-Id": "phone-1"}


def add(client, **kw):
    body = {"date": "2026-11-20", "employer": "Sharma ji", "site": "Dwarka", "hours": 8, "amount": 800} | kw
    r = client.post("/api/entries", json=body, headers=H)
    assert r.status_code == 201, r.text
    return r.json()


def test_health(client):
    assert client.get("/api/health").json()["ok"] is True


def test_entry_crud(client):
    e = add(client)
    assert e["paid"] == 0 and e["employer"] == "Sharma ji"
    assert client.get(f"/api/entries/{e['id']}", headers=H).status_code == 200

    r = client.patch(f"/api/entries/{e['id']}", json={"amount": 900, "site": "Rohini"}, headers=H)
    assert r.json()["amount"] == 900 and r.json()["site"] == "Rohini"

    assert client.delete(f"/api/entries/{e['id']}", headers=H).status_code == 204
    assert client.get(f"/api/entries/{e['id']}", headers=H).status_code == 404


def test_validation(client):
    bad = [
        {"employer": "", "amount": 800},
        {"employer": "A", "amount": 0},
        {"employer": "A", "amount": 800, "hours": 25},
        {"employer": "A", "amount": 800, "date": "27-11-2026"},
    ]
    for b in bad:
        assert client.post("/api/entries", json=b, headers=H).status_code == 422, b


def test_devices_are_isolated(client):
    e = add(client)
    other = {"X-Device-Id": "phone-2"}
    assert client.get("/api/entries", headers=other).json() == []
    assert client.get(f"/api/entries/{e['id']}", headers=other).status_code == 404
    assert client.get("/api/entries", headers={"X-Device-Id": "bad id!"}).status_code == 400


def test_payment_applies_to_oldest_days_first(client):
    old = add(client, date="2026-11-01", amount=500)
    new = add(client, date="2026-11-05", amount=800)
    add(client, employer="Gupta ji", amount=600)

    r = client.post("/api/payments", json={"employer": "Sharma ji", "amount": 700, "date": "2026-11-06"}, headers=H)
    assert r.status_code == 201
    assert r.json()["applied"] == 700 and r.json()["unapplied"] == 0

    paid = {e["id"]: e["paid"] for e in client.get("/api/entries", headers=H).json()}
    assert paid[old["id"]] == 500 and paid[new["id"]] == 200

    over = client.post("/api/payments", json={"employer": "Sharma ji", "amount": 1000}, headers=H).json()
    assert over["applied"] == 600 and over["unapplied"] == 400


def test_summary(client):
    add(client, amount=800)
    add(client, amount=800, date="2026-11-21")
    add(client, employer="Gupta ji", amount=600, hours=6)
    client.post("/api/payments", json={"employer": "Gupta ji", "amount": 600}, headers=H)
    s = client.get("/api/summary", headers=H).json()
    assert s["earned"] == 2200 and s["paid"] == 600 and s["due"] == 1600 and s["days"] == 3 and s["hours"] == 22
    assert s["employers"][0]["employer"] == "Sharma ji" and s["employers"][0]["due"] == 1600


def test_profile_roundtrip(client):
    assert client.get("/api/profile", headers=H).json()["name"] == ""
    p = {"name": "Ramesh", "phone": "9876500000", "city": "Delhi", "skills": "Mason", "experience": "6", "daily_rate": "800", "langs": "Hindi"}
    assert client.put("/api/profile", json=p, headers=H).status_code == 200
    assert client.get("/api/profile", headers=H).json() == p
    assert client.put("/api/profile", json={"phone": "98-76"}, headers=H).status_code == 422


def test_voice_without_key(client):
    st = client.get("/api/voice/status").json()
    assert st["provider"] == "browser" and st["sarvam_configured"] is False
    r = client.post("/api/voice/tts", json={"text": "नमस्ते", "lang": "hi-IN"})
    assert r.status_code == 503 and "key not set" in r.json()["detail"]
    r = client.post("/api/voice/stt", files={"audio": ("a.webm", b"xx", "audio/webm")})
    assert r.status_code == 503


def test_voice_calls_sarvam(client, monkeypatch):
    import httpx

    monkeypatch.setenv("SARVAM_API_KEY", "test-key")
    seen = {}

    def handler(req: httpx.Request):
        seen[req.url.path] = req.headers.get("api-subscription-key")
        if req.url.path == "/speech-to-text":
            seen["mode"] = b'name="mode"\r\n\r\ntranslit' in req.content
            return httpx.Response(200, json={"transcript": "aaj aath ghante kaam kiya", "language_code": "hi-IN"})
        return httpx.Response(200, json={"audios": ["UklGRg=="]})

    real = httpx.AsyncClient

    def fake(*a, **kw):
        kw["transport"] = httpx.MockTransport(handler)
        return real(*a, **kw)

    monkeypatch.setattr(httpx, "AsyncClient", fake)
    r = client.post("/api/voice/stt", files={"audio": ("a.webm", b"xx", "audio/webm")}, data={"lang": "hi-IN", "mode": "translit"})
    assert r.status_code == 200 and r.json()["transcript"] == "aaj aath ghante kaam kiya"
    r = client.post("/api/voice/tts", json={"text": "नमस्ते", "lang": "hi-IN"})
    assert r.json() == {"audio_base64": "UklGRg==", "format": "wav"}
    assert seen == {"/speech-to-text": "test-key", "/text-to-speech": "test-key", "mode": True}
    assert client.post("/api/voice/stt", files={"audio": ("a.webm", b"xx", "audio/webm")}, data={"mode": "shout"}).status_code == 400


def test_client_ids_make_sync_retries_safe(client):
    eid = "11111111-2222-3333-4444-555555555555"
    a = add(client, id=eid)
    b = add(client, id=eid)
    assert a["id"] == b["id"] == eid
    assert len(client.get("/api/entries", headers=H).json()) == 1
    assert client.post("/api/entries", json={"id": eid, "employer": "X", "amount": 1}, headers={"X-Device-Id": "other"}).status_code == 409

    pid = "aaaaaaaa-2222-3333-4444-555555555555"
    first = client.post("/api/payments", json={"id": pid, "employer": "Sharma ji", "amount": 300}, headers=H).json()
    again = client.post("/api/payments", json={"id": pid, "employer": "Sharma ji", "amount": 300}, headers=H).json()
    assert first["applied"] == 300 and again["applied"] == 0
    assert client.get("/api/entries", headers=H).json()[0]["paid"] == 300
    assert len(client.get("/api/payments", headers=H).json()) == 1


def test_delete_all_data(client):
    add(client)
    client.put("/api/profile", json={"name": "Ramesh"}, headers=H)
    other = {"X-Device-Id": "phone-2"}
    client.post("/api/entries", json={"employer": "A", "amount": 1}, headers=other)
    assert client.delete("/api/data", headers=H).status_code == 204
    assert client.get("/api/entries", headers=H).json() == []
    assert client.get("/api/profile", headers=H).json()["name"] == ""
    assert len(client.get("/api/entries", headers=other).json()) == 1


def test_complaints(client):
    cid = "bbbbbbbb-2222-3333-4444-555555555555"
    body = {"id": cid, "employer": "Sharma ji", "amount_due": 1600, "days": 2, "channel": "print"}
    r = client.post("/api/complaints", json=body, headers=H)
    assert r.status_code == 201 and r.json()["amount_due"] == 1600
    assert client.post("/api/complaints", json=body, headers=H).status_code == 201  # retry is safe
    assert len(client.get("/api/complaints", headers=H).json()) == 1
    assert client.get("/api/complaints", headers={"X-Device-Id": "other"}).json() == []
    assert client.post("/api/complaints", json={**body, "id": None, "channel": "fax"}, headers=H).status_code == 422
    client.delete("/api/data", headers=H)
    assert client.get("/api/complaints", headers=H).json() == []


def test_avatars(client):
    aid = "cccccccc-2222-3333-4444-555555555555"
    cfg = {"id": aid, "name": "Ramesh", "profession": "plumber", "thumbnail": "data:image/png;base64,AAAA"}
    r = client.put(f"/api/avatars/{aid}?active=true", json=cfg, headers=H)
    assert r.status_code == 200 and "thumbnail" not in r.json()
    bid = "dddddddd-2222-3333-4444-555555555555"
    client.put(f"/api/avatars/{bid}", json={"id": bid, "name": "Copy", "profession": "painter"}, headers=H)
    got = client.get("/api/avatars", headers=H).json()
    assert {a["id"] for a in got["avatars"]} == {aid, bid} and got["active"] == aid
    assert client.post(f"/api/avatars/{bid}/active", headers=H).status_code == 204
    assert client.get("/api/avatars", headers=H).json()["active"] == bid
    assert client.put(f"/api/avatars/{aid}", json={"profession": "x"}, headers={"X-Device-Id": "other"}).status_code == 409
    assert client.put("/api/avatars/not-a-uuid", json={"profession": "x"}, headers=H).status_code == 422
    assert client.delete(f"/api/avatars/{bid}", headers=H).status_code == 204
    assert len(client.get("/api/avatars", headers=H).json()["avatars"]) == 1


def test_voice_uses_gemini_when_key_set(client, monkeypatch):
    import base64

    from app.services import gemini

    monkeypatch.setenv("GEMINI_API_KEY", "test-key")

    async def fake_generate(s, models, payload, timeout=30):
        if models == (gemini.TTS_MODEL,):
            assert payload["generationConfig"]["speechConfig"]["voiceConfig"]["prebuiltVoiceConfig"]["voiceName"] == "Charon"
            return {"candidates": [{"content": {"parts": [{"inlineData": {"data": base64.b64encode(b"\0\0" * 10).decode()}}]}}]}
        assert "Latin letters" in payload["contents"][0]["parts"][0]["text"]
        return {"candidates": [{"content": {"parts": [{"text": "kal Rohini mein plumber chahiye"}]}}]}

    monkeypatch.setattr(gemini, "_generate", fake_generate)
    st = client.get("/api/voice/status").json()
    assert st["provider"] == "gemini" and st["cloud_configured"] is True
    r = client.post("/api/voice/stt", files={"audio": ("a.webm", b"xx", "audio/webm")}, data={"lang": "hi-IN", "mode": "translit"})
    assert r.json()["transcript"] == "kal Rohini mein plumber chahiye"
    audio = base64.b64decode(client.post("/api/voice/tts", json={"text": "namaste", "lang": "hi-IN", "voice": "male"}).json()["audio_base64"])
    assert audio[:4] == b"RIFF" and audio[8:12] == b"WAVE"


def test_ai_understand_uses_gemini_and_falls_back(client, monkeypatch):
    from app.services import gemini

    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setattr(gemini, "extract_json", lambda s, sys, user: {"trade": "electrician", "area": "Dwarka", "when": "today", "budget": 300})
    r = client.post("/api/ai/understand", json={"text": "இன்று த்வாரகாவில் எலக்ட்ரீஷியன் வேணும்", "lang": "ta"}).json()
    assert r["engine"] == "llm" and r["fields"]["area"] == "Dwarka" and r["complete"]

    def boom(*a):
        raise gemini.GeminiError(503, "busy")

    monkeypatch.setattr(gemini, "extract_json", boom)
    r = client.post("/api/ai/understand", json={"text": "plumber chahiye"}).json()
    assert r["engine"] == "rules" and r["fields"]["trade"] == "plumber"


def test_normalize_any_language_to_hinglish(client, monkeypatch):
    from app.services import gemini

    assert client.post("/api/ai/normalize", json={"text": "எவ்வளவு பாக்கி?", "lang": "ta"}).json()["engine"] == "none"
    monkeypatch.setenv("GEMINI_API_KEY", "k")
    monkeypatch.setattr(gemini, "rewrite", lambda s, i, t: "kitna baaki hai")
    assert client.post("/api/ai/normalize", json={"text": "எவ்வளவு பாக்கி?", "lang": "ta"}).json()["text"] == "kitna baaki hai"


def test_understand_fast_path_skips_ai_when_rules_understand(client, monkeypatch):
    from app.services import gemini

    monkeypatch.setenv("GEMINI_API_KEY", "k")

    def never(*a):
        raise AssertionError("AI should not be called")

    monkeypatch.setattr(gemini, "extract_json", never)
    r = client.post("/api/ai/understand", json={"text": "Kal Rohini mein plumber chahiye, paanch sau tak", "lang": "hinglish"}).json()
    assert r["engine"] == "rules" and r["complete"] and r["fields"]["budget"] == 500
