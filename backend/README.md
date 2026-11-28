# Hunar Bol API

FastAPI + SQLite. Starts with no keys and no `.env` file.

```bash
uv venv .venv && uv pip install -p .venv -r requirements.txt
.venv/bin/uvicorn app.main:app --reload --port 8080   # http://localhost:8080/docs
.venv/bin/python -m pytest -q
```

Every request may send `X-Device-Id` (letters, digits, dashes). Rows are scoped to it until accounts exist.

| Method | Path | What it does |
|---|---|---|
| GET | /api/health | Liveness |
| GET/POST | /api/entries | List (filter `employer`, `month=YYYY-MM`) / add a workday |
| GET/PATCH/DELETE | /api/entries/{id} | One workday |
| GET/POST | /api/payments | List / record money received; applied to the oldest unpaid days first |
| GET | /api/summary | Totals and dues per employer (`month` optional) |
| GET/PUT | /api/profile | Worker profile |
| GET | /api/voice/status | Whether Sarvam is configured |
| POST | /api/voice/stt | Audio file → transcript (Sarvam `saaras:v3`) |
| POST | /api/voice/tts | Text → base64 WAV (Sarvam `bulbul:v3`) |

Without `SARVAM_API_KEY` the voice endpoints answer 503 "key not set" and the web app keeps using the browser's speech engine.
