# Testing

## Pyramid

| Layer | Tool | Where | Runs |
|---|---|---|---|
| API unit + integration | pytest + FastAPI TestClient | `backend/tests/` | every push; SQLite and PostgreSQL |
| Type safety | TypeScript `tsc --noEmit` | `frontend/` | every push |
| Build | `next build` | `frontend/` | every push |
| Container smoke (judge path) | docker compose + `scripts/smoke.sh` | CI `compose` job | every push |
| Deployed smoke | `scripts/smoke.sh <url>` | dev (Falcon Dev URL) and prod | every deploy |
| Manual UX | phone viewport in Chrome, Android emulator (Pixel 7) | — | each UI change |

## What the API tests cover (23 tests)

- Ledger: create/list/update/delete workdays, idempotent client ids, payments against oldest dues,
  summary, profile, complaints, avatars, delete-all, device scoping, voice "key not set".
- Auth: register → me → logout, duplicate phone 409, wrong PIN 401, phone/PIN validation,
  **lockout after 5 wrong PINs**, persona switch creates both profiles, guest data claimed on
  sign-up, change PIN, admin-only analytics.
- Marketplace: job posted from a voice transcript (trade, area, budget extracted), matching only
  the right trade, feed reasons, notifications, response, chat both ways, **only the customer can
  assign, only the assigned worker can complete**, rating updates the worker, wage ledger entry
  created, privacy of cancelled jobs, sign-in required.
- AI: clarifying question for a missing field, context carried across turns, Devanagari input and
  questions.
- Ops: `/api/ready` reports the schema version; security headers and request id present.

## Running

```bash
cd backend
.venv/bin/python -m pytest -q                                   # SQLite
docker run -d --name pg -e POSTGRES_PASSWORD=pg -p 55432:5432 postgres:16-alpine
TEST_DATABASE_URL=postgresql://postgres:pg@localhost:55432/postgres .venv/bin/python -m pytest -q
cd ../frontend && npx tsc --noEmit && npm run build
docker compose up -d --build && scripts/smoke.sh http://localhost:3000
```

## Planned

- Playwright end-to-end: customer posts by typed voice text → worker says yes → assign → complete → rate.
- NLU evaluation set: 200 utterances per language with expected fields; report field accuracy and
  average clarifying turns; run in CI as a non-blocking report.
- Load test (k6) on `/api/jobs` feed and chat polling: target p95 < 300 ms at 200 rps on one replica.
- Accessibility: axe checks in Playwright; screen-reader pass on Android TalkBack.
