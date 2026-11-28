# Hunar Bol

**Apna kaam bolo, hisaab rakho.** A voice-first wage record for India's daily-wage tradespeople.
A worker speaks each day's work and each payment in their own language; the app keeps a dated,
confirmed record, tells them what is owed, turns unpaid wages into a complaint letter, and builds
proof of days worked for welfare-board registration. Each worker is represented by a 3D avatar of
their trade, and a voice assistant, **Saathi**, answers by voice.

## Run it (one command)

```bash
docker compose up --build
```

- App: http://localhost:3000
- API: http://localhost:8080 (docs at http://localhost:8080/docs)

No API key, no `.env` file and no account are needed. Everything, including voice, works with the
browser's built-in speech engine. Use Chrome for speech input; every voice action can also be typed.

Optional: copy `.env.example` to `.env` and set `SARVAM_API_KEY` to use Sarvam AI for speech
(chosen in Settings → Voice engine). Without it the app shows "key not set" for that engine and
keeps using the browser.

## What it does

| Area | What the worker can do |
|---|---|
| **Log work by voice** | "Aaj Dwarka site pe aath ghante kaam kiya, aath sau rupaye, Sharma ji". The app reads every field back ("Sharma, Dwarka, 8 ghante, ₹800. Kya ye sahi hai?") and saves only on "haan". |
| **Fix by voice** | While a card is open: "aath sau nahi, nau sau", "Dwarka nahi Rohini", "das ghante", "nahi". |
| **Payments** | "Sharma ji ne paanch sau diye" opens a payment card; money is never saved without a yes. Payments are applied to the oldest unpaid days first. Unclear names show "Kaun se thekedaar?" with choices. |
| **Dues** | "Kitna baaki hai?" is answered aloud. Per-employer balances, payment history. |
| **Complaint letter** | Unpaid wages become a letter for the district Labour Office (Hindi or English) listing every unpaid day; print, share on WhatsApp or copy. Each complaint is recorded with its date. |
| **Proof of work days** | Days worked in the last 12 months against the usual 90-day welfare-board requirement, a monthly chart, and a printable statement with a block for the employer's signature. |
| **Wage report** | Monthly record, printable / save as PDF. |
| **Profile by voice** | "Main Ramesh, plumber hoon, bees saal ka experience, Dwarka mein kaam karta hoon" fills the profile after a read-back. |
| **3D avatar** | Avatar Studio: 7 trades (plumber, electrician, carpenter, mechanic, painter, technician, construction worker) with trade outfits and tools, skin tones, hair, face, expressions, poses, accessories (gamchha, tool belt…), personality traits; save, duplicate, reset, view from four angles. Home is built around it. |
| **Saathi assistant** | Opens from the mic key on any screen. Browser speech recognition and synthesis, female or male voice, hands-free mode. Answers dues, earnings, "main kaun hoon", opens pages, and hands work/payment sentences to the confirm card. |
| **Languages** | Screens in Hindi (Devanagari), Hinglish, English, Bengali, Marathi, Telugu, Tamil, Gujarati, Kannada, Malayalam. Voice understanding is Hindi/Hinglish today. |
| **Offline first** | Every change is saved on the phone first and synced to the API when online; a header dot shows Saved / Saving / Offline. |
| **Access** | Large text, high contrast, spoken replies on/off, keyboard and screen-reader labels, reduced motion respected. |

## Project layout

```
frontend/   Next.js 15, React 19, Tailwind 4, shadcn/ui, three.js (react-three-fiber)
  app/        pages: home, kaam, hisaab, avatar, welcome, profile, report, welfare, complaint, help, settings
  components/ avatar engine (components/avatar), assistant, confirm cards, shell
  lib/        parsers, sync, speech, i18n, avatar data + store, assistant brain
  locales/    10 languages
backend/    FastAPI + SQLite
  app/routers entries, payments, summary, profile, complaints, avatars, voice
  tests/      pytest
docs/       concept.md, TRD.md, pitch-deck.md, demo-script.md
```

## Develop without Docker

```bash
cd backend && uv venv .venv && uv pip install -p .venv -r requirements.txt
.venv/bin/uvicorn app.main:app --reload --port 8080
.venv/bin/python -m pytest -q

cd frontend && npm install && npm run dev        # http://localhost:3000, proxies /api to :8080
```

## Environment variables (all optional)

| Name | Used by | Default |
|---|---|---|
| `SARVAM_API_KEY` | api: Sarvam speech-to-text / text-to-speech | empty: browser speech is used |
| `DB_PATH` | api: SQLite file | `data/hunarbol.db` (`/data/hunarbol.db` in Docker, kept in a volume) |
| `BACKEND_URL` | web: where `/api` is proxied (set at build time) | `http://localhost:8080`; `http://api:8080` in Docker |

## More

- [docs/concept.md](docs/concept.md): problem, users, product concept, impact
- [docs/TRD.md](docs/TRD.md): technical design as built
- [docs/pitch-deck.md](docs/pitch-deck.md): deck text (problem, users, dependencies, launch plan)
- [docs/demo-script.md](docs/demo-script.md): 3-minute demo walk-through

## Known limits

- Speech input needs Chrome (or a Sarvam key). Other browsers use the typed box.
- Voice understanding is rule-based Hindi/Hinglish; other languages are screen text only for now.
- Accounts are not built yet: data is scoped to a random device id.
- Avatar option names (hairstyles, tools) are translated in Hindi, Hinglish and English; other languages show English for these.
