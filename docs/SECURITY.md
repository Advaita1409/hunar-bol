# Security

## Threat model (summary)

Assets: accounts (phone + PIN), personal data (name, phone, area, wages), job and chat content,
admin analytics. Actors: anonymous internet users, a signed-in user trying to see or change
another user's data, someone with the phone in hand (shared phones are common), a compromised
dependency or provider.

## Controls in place

| Area | Control | Where |
|---|---|---|
| Credentials | 6-digit PIN hashed with scrypt (N=2^14, r=8, p=1) and per-user salt; constant-time compare | `security.py` |
| Brute force | 5 wrong PINs per phone / 15 min → 429; 20 auth requests / min / IP | `routers/auth.py`, `RateLimiter` |
| Sessions | random 256-bit tokens; only SHA-256 stored; 30-day expiry; revoked on logout; other sessions revoked on PIN change | `auth.py`, `deps.py` |
| Cookies | `hb_session` httpOnly, SameSite=Lax, Secure in production (`COOKIE_SECURE=true`) | `auth.py` |
| CSRF | SameSite=Lax cookie + JSON-only APIs (no form posts) + same-origin proxy; CORS off unless `CORS_ORIGINS` set | `main.py` |
| Authorisation | every job/chat handler checks the caller's relation to the job; 404 for jobs you may not see | `routers/jobs.py` |
| Data scoping | ledger rows keyed by owner (`u:<id>` or device id); every query filters by it | `deps.device_id` |
| Input validation | Pydantic models with lengths, ranges and patterns; phone and PIN formats | all routers |
| SQL injection | parameterised queries only; table names in f-strings come from fixed tuples | all |
| Transport | HTTPS by Vercel and Railway; HSTS at the edge | platform |
| Headers | CSP (no `unsafe-eval` in production), X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy (mic self only) | `next.config.ts`, `observability.py` |
| Shared phones | sign-out clears the cached ledger on the device | `lib/auth.tsx` |
| Audit | append-only `audit_log` for auth and job actions, with IP | `services/records.py` |
| Admin | analytics only for `ADMIN_PHONES` | `routers/inbox.py` |
| Secrets | none in the repo; `.env.example` placeholders; GitHub/Railway/Vercel secret stores | DEPLOYMENT.md |
| Containers | non-root user in the API image; slim base | `backend/Dockerfile` |
| Privacy | AI providers never receive phone or PIN; client events accept scalar props only | `llm.py`, `/api/events` |
| Proxies | client IP taken from uvicorn's proxy-resolved address, not a raw header | `deps.client_ip` |

## Known gaps (tracked in GAP_ANALYSIS.md)

- No OTP: anyone who knows a phone number can register it first. Plan: SMS/WhatsApp OTP at sign-up
  and PIN reset (needs DLT registration and a provider).
- PIN reset needs OTP; today a forgotten PIN means a new account.
- Rate limiter is per process; use Redis when running more than one replica.
- No report/block for users, no content moderation on chat.
- Dependency scanning (Dependabot, `pip-audit`, `npm audit`) to be added to CI.
- `--forwarded-allow-ips=*` assumes the API is reachable only through the platform proxy (true on
  Railway); do not expose port 8080 publicly elsewhere.

## Reporting

Security issues: open a private GitHub security advisory on the repository.

## Data protection (India DPDP Act 2023)

Purpose-limited collection (phone, name, trade, area, wages); deletion on request
(`DELETE /api/data`, account deletion planned); data stored in-region where the provider allows
(Railway region choice, India regions for Azure); no sale or sharing of data.
