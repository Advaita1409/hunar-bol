# Gap analysis

Status as of 29 Nov 2026. ✅ done · 🟡 partial · ❌ missing. Priority: P0 before the Round 2
deadline (30 Nov), P1 for the Round 3 finale, P2 after.

## 1. Round 2 submission compliance review

| Requirement | Status | Evidence / action |
|---|---|---|
| Public GitHub repo | ✅ | `Advaita1409/hunar-bol` is public |
| `docker-compose.yml`, one command | ✅ | web :3000 + api :8080; CI `compose` job proves it |
| Port shows the app, not a default page | ✅ | `ports: 3000:3000` → Next.js app; smoke test checks the page |
| Starts with no secret keys | ✅ | browser speech + rules NLU + SQLite; voice/LLM endpoints say "key not set" |
| `.env.example`, starts without `.env` | ✅ | root `.env.example`; compose passes no env file |
| ≥ 300 lines of own code | ✅ | ~10,500 lines of app code (excluding generated shadcn/ui) |
| Main task done by speaking | ✅ | worker logs work/payments by voice; customer posts a job by voice; Saathi assistant |
| Demo video ≤ 3 min (YouTube) | ❌ P0 | owner to record; follow `docs/demo-script.md` (update for the two personas) |
| Pitch deck PDF: problem/solution, users and size, dependencies and what if they fail, launch plan | 🟡 P0 | content in `docs/pitch-deck.md`; add the marketplace and the provider table from AI_ARCHITECTURE.md, export to PDF |
| Live link (optional bonus) | 🟡 P0 | pipeline and configs ready; needs Railway/Vercel accounts linked (DEPLOYMENT.md) |
| Code on the default branch | ❌ P0 | work is on branch `Advaita1409`; merge to `main` before submitting, judges clone the default branch |

**Architecture recommendations for the submission**

1. Merge to `main`, then run the "friend test": fresh clone → `docker compose up --build` → open :3000.
2. Lead the demo with the voice flows, not the marketplace plumbing: worker speaks a workday;
   customer speaks a job; worker says "haan".
3. Keep the live link on Railway + Vercel free tiers; if they are not set up in time, the Docker
   path alone fully meets the rules.

## 2. Functional

| Area | Status | Gap | Pri |
|---|---|---|---|
| Accounts, two personas, switch, logout | ✅ | — | |
| Guest mode + claim on sign-in | ✅ | — | |
| OTP verification of phone | ❌ | anyone can register a number they don't own | P1 |
| Forgot PIN | ❌ | needs OTP | P1 |
| Account deletion | ❌ | `DELETE /api/data` covers the ledger only | P1 |
| Job posting by voice with clarifying questions | ✅ | — | |
| Matching | 🟡 | rules score; no distance (no geo), no availability calendar | P1 |
| Job responses, assign, complete, rate | ✅ | — | |
| Ledger entry from closed job | ✅ | payment for the job still recorded manually by the worker | P2 |
| Chat | 🟡 | text only, polling; no voice notes, no read receipts | P1 |
| Notifications | 🟡 | in-app only; no push/SMS/WhatsApp | P1 |
| Seeker home in the voice assistant | 🟡 | Saathi handles worker commands; customer job posting is on the Jobs screen | P1 |
| Reviews visible on worker profile page | ❌ | rating shown on cards only | P2 |
| Report / block user | ❌ | trust and safety | P1 |
| Payments in-app (UPI) | ❌ | out of scope for prototype | P2 |

## 3. Non-functional

| Area | Status | Gap | Pri |
|---|---|---|---|
| Works offline | 🟡 | ledger yes (outbox); jobs and chat need network | P2 |
| Performance | 🟡 | no load test yet; polling (20–30 s, chat 5 s) | P1 |
| Scalability | 🟡 | stateless API, indexed queries; rate limiter and metrics are per process | P1 |
| Accessibility | 🟡 | large targets, labels, voice + typed fallback; no automated axe checks | P1 |
| Localisation | 🟡 | new marketplace strings in hi/hinglish/en; 7 other languages fall back to English | P1 |
| Browser support | 🟡 | browser speech needs Chrome/Android; iOS needs the Sarvam/Azure path | P1 |

## 4. Security

See SECURITY.md. Main gaps: OTP, PIN reset, distributed rate limiting, dependency scanning in CI
(Dependabot, pip-audit, npm audit), report/block, chat moderation, retention clean-up job for
`login_attempts` and `events` (90 days).

## 5. Deployment

| Item | Status | Gap |
|---|---|---|
| Docker local | ✅ | — |
| Railway config + pre-deploy migrations | ✅ | owner must create project, environments, tokens |
| Vercel config | ✅ | owner must import the repo and set `BACKEND_URL` |
| GitHub Actions CI | ✅ | runs on push/PR |
| Deploy pipeline with approval | ✅ | needs secrets and the `production` environment reviewers |
| Falcon Dev URL | 🟡 | to be set as `FALCON_DEV_URL` once the dev deployment exists (assumed: the stable dev web URL) |
| Backups | ❌ | enable Railway PostgreSQL backups for production |

## 6. Monitoring and observability

| Item | Status | Gap |
|---|---|---|
| Structured JSON logs with request id | ✅ | — |
| Liveness / readiness | ✅ | `/api/health`, `/api/ready` (Railway health check) |
| Metrics | 🟡 | `/api/metrics` per process; export to Prometheus/Grafana or Railway metrics later |
| Error tracking | 🟡 | Sentry hook via `SENTRY_DSN` (add `sentry-sdk` to requirements when enabled) |
| Uptime alerting | ❌ | external uptime check on `/api/ready` (e.g. Better Stack) |
| Product analytics | 🟡 | `events` table + admin summary; no dashboard UI |
| Frontend error reporting | ❌ | Sentry for Next.js |

## 7. AI

| Item | Status | Gap |
|---|---|---|
| Rules NLU (no key) | ✅ | trade lexicon covers 9 trades; area detection depends on "mein/में/in" phrasing |
| LLM extraction (optional) | ✅ | OpenAI/Azure compatible; not evaluated on a labelled set |
| Clarifying questions | ✅ | hi (Devanagari), hinglish, en; other languages fall back to English questions |
| Natural voice replies | 🟡 | browser TTS or Sarvam; Azure Speech not yet wired |
| Evaluation set and metrics | ❌ | P1 |
| Cost controls (quotas per user) | ❌ | P1 |
| Voice intent for worker replies ("haan" on a job by voice) | 🟡 | buttons + typed; mic on job detail planned | P1 |

## 8. Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Judges' machine can't build images (slow network) | low | high | images are slim; compose tested in CI |
| Railway/Vercel not linked in time | medium | low | live link is optional |
| Persona meaning misread (A1) | low | medium | labels configurable; data model supports both |
| Speech quality in noisy sites | high | medium | typed fallback, read-back before saving, Sarvam option |
