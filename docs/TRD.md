# Hunar Bol: technical design (as built)

## Architecture

```
Browser (Next.js app, offline-first)
  ├─ UI pages (app/*), shell, avatar engine (three.js), Saathi assistant
  ├─ lib/parse*.ts        rule-based Hinglish/Hindi understanding (no AI key)
  ├─ lib/speech.ts        speech in/out: browser engine (default) or Sarvam via API
  ├─ lib/sync.ts          localStorage first, outbox → API, pull API copy
  └─ /api/*  ── proxied by Next.js ──►  FastAPI (port 8080) ── SQLite (/data volume)
                                           └─ optional: Sarvam AI (speech) if SARVAM_API_KEY
```

- **Frontend:** Next.js 15 (App Router, static pages, `output: standalone`), React 19, TypeScript,
  Tailwind 4, shadcn/ui (Radix), lucide icons, three.js via @react-three/fiber and drei.
- **Backend:** Python 3.12, FastAPI, SQLite (stdlib), httpx for Sarvam.
- **Deploy:** `docker compose up --build`: `web` on 3000, `api` on 8080, named volume for the database.

## Data model (SQLite)

| Table | Fields |
|---|---|
| entries | id, device_id, date, employer, site, hours, amount, paid, transcript, created_at |
| payments | id, device_id, date, employer, amount |
| profiles | device_id, name, phone, city, skills, experience, daily_rate, langs |
| complaints | id, device_id, employer, amount_due, days, channel (print/share/copy), created_at |
| avatars | id, device_id, config (JSON), is_active |

Rows are scoped by the `X-Device-Id` header (a random id per phone) until accounts exist.
Ids are created on the phone so a retried sync never duplicates a workday, payment or complaint.

## API

| Method | Path | Purpose |
|---|---|---|
| GET | /api/health | liveness |
| GET, POST | /api/entries | list (employer, month filters) / add workday |
| GET, PATCH, DELETE | /api/entries/{id} | one workday |
| GET, POST | /api/payments | list / record payment (oldest unpaid days first; reports applied/unapplied) |
| GET | /api/summary | totals and dues per employer |
| GET, PUT | /api/profile | worker profile |
| GET, POST | /api/complaints | complaint records |
| GET | /api/avatars | avatars and the active one |
| PUT | /api/avatars/{id}?active= | save avatar description (thumbnails stay on the phone) |
| POST | /api/avatars/{id}/active | make an avatar the worker's identity |
| DELETE | /api/avatars/{id} | delete avatar |
| DELETE | /api/data | delete everything for this device |
| GET | /api/voice/status | which speech engine is available |
| POST | /api/voice/stt | audio → text (Sarvam saaras:v3); 503 "key not set" without a key |
| POST | /api/voice/tts | text → speech (Sarvam bulbul:v3); 503 without a key |

## Sync (lib/sync.ts)

Every change is written to localStorage and appended to an outbox. The outbox is sent in order;
on failure it waits and retries on the next change, on app start, on `online` and on return to the
tab. When the outbox is empty, the API's copy replaces the local copy and screens re-read it.
Data saved before the API existed is migrated once (payments are replayed so balances match).

## Voice

- **Input:** `createBestRecognizer()` returns a common `Recognizer` interface. Default: browser
  `SpeechRecognition` (hi-IN). Optional: Sarvam (MediaRecorder, stops after 2 s of silence or
  30 s, `translit` mode so Hindi comes back in Latin letters for the parser).
- **Output:** `speak()` uses `speechSynthesis` with a female or male voice chosen by voice name
  (pitch fallback when the phone has no voice of that gender; Indian-English voice for Hinglish),
  or Sarvam when chosen and configured.
- **Assistant brain:** `lib/assistant/brain.ts` defines `Brain { reply(input, ctx) → { text,
  navigate?, command?, stop? } }`. The default brain is local and rule-based; `registerBrain()` lets
  an LLM-backed brain (OpenAI, Claude, Gemini) replace it without UI changes. Speech providers
  (Azure, ElevenLabs) plug in behind `Recognizer` / `speak()` the same way.
- **Understanding:** `lib/parse.ts` (workday, payment, question), `lib/parseCorrection.ts`
  (yes / no / fix one field), `lib/parseProfile.ts` (profile). Hindi words are mapped to Hinglish
  as whole words only.

## Avatar engine

- `lib/avatar/types.ts`: the avatar is data (`AvatarConfig`).
- `lib/avatar/professions.ts`: registry; each profession lists allowed outfits, headwear, tools and
  accessories and its defaults. `registerProfession()` adds one.
- `components/avatar/parts.tsx`, `gear.tsx`, `AvatarModel.tsx`: procedural stylised character from
  primitives (no model downloads); pose rig for the arms; idle motion off under reduced motion.
- `AvatarScene.tsx`: lights, contact shadow, camera presets (front, ¾, side, back), orbit controls,
  thumbnail capture. `AvatarStage.tsx`: lazy-loads the scene, shows an SVG silhouette while loading
  and when WebGL is unavailable.
- `lib/avatar/store.ts`: saved avatars, active avatar, duplicate/reset/delete, synced to the API.

## Internationalisation

`locales/*.json` for 10 languages; missing keys fall back to English. `LANGS` in `lib/i18n.tsx`
drives every language picker and the speech-output tag.

## Security and privacy

- No secrets in the client; Sarvam key stays on the server. Starts with no keys.
- CSP and security headers in `next.config.ts` (eval and websocket only in development).
- Input validation with Pydantic on every endpoint; device ids and record ids are pattern-checked.
- Export and delete-all in Settings (deletes on the phone and the server).

## Testing

- Backend: `pytest` (13 tests: CRUD, validation, device isolation, payments order, summary, profile,
  complaints, avatars, voice with and without a key against a mocked Sarvam).
- Frontend: `tsc --noEmit`, `next build`; parsers checked on example phrases; flows checked in a
  browser at phone and laptop sizes.
