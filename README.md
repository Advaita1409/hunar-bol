# Hunar Bol

Speak your work profile and each workday. Keep a wage record in your own language.

## Run (one command)

```bash
docker compose up --build
```

Open http://localhost:3000. No API key is needed.

## What works now (prototype)

- Press the mic and speak in Hindi or Hinglish. Chrome's built-in speech recognition is used.
- A workday ("Aaj Dwarka site pe aath ghante kaam kiya, aath sau rupaye, Sharma ji") is read back and confirmed before saving.
- "Sharma ji ka kitna baaki hai?" is answered aloud.
- "Sharma ji ko paanch sau diye" applies a payment to the oldest unpaid days.
- Typed input works everywhere a voice command does.
- Data is stored in the browser (localStorage). Accounts and the backend come next.

## Known limits

- Payments are applied straight away, without a confirmation card yet.
- Speech recognition works best in Chrome. Firefox and some iOS browsers fall back to typing.
- Data lives in one browser only.

See `round2/TRD.md` and `round2/concepts.md` in the project folder for the full plan.
