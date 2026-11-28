# Hunar Bol: pitch deck text

## 1. Hunar Bol
Apna kaam bolo, hisaab rakho. A voice-first wage record for India's daily-wage tradespeople.

## 2. Problem
- Daily-wage workers agree wages out loud and keep no record.
- Contractors short-pay or delay; with no record the worker cannot prove what is owed.
- Welfare boards ask for proof of days worked; the worker has none.
- Existing apps need typing, reading and English menus.

## 3. Solution
- Speak the day's work and payments in Hindi or Hinglish; every amount is read back and confirmed.
- Ask "Kitna baaki hai?" and hear the answer.
- One tap turns unpaid wages into a complaint letter for the Labour Office.
- Days worked become a signed statement for welfare-board registration.
- A 3D avatar of your trade gives each worker an identity they own; Saathi answers by voice.

## 4. Who it is for
- Masons, painters, plumbers, electricians, carpenters and helpers: self-employed and contract
  workers in cities and towns, many of them migrants, on basic Android phones.
- India's unorganised workforce runs to hundreds of millions; e-Shram has about 30 crore
  registrations [check latest figure].
- Pilot: 500 workers in one city with a union or NGO partner.

## 5. How it works (demo)
Speak → read-back → "haan" → saved. Payment → confirm card. Dues → spoken answer. Complaint letter.
Proof of days. Avatar Studio. Saathi hands-free.

## 6. What it depends on
- **Voice:** the browser's built-in speech recognition and speech synthesis (no cost, no key).
  If it is missing (non-Chrome browsers) or fails, every action can be typed.
- **Optional:** Sarvam AI for Indian-language speech. If it gets costly or stops working, the app
  falls back to the browser engine automatically; nothing else changes.
- **Understanding:** our own rule-based parser runs on the phone, so no AI model is needed. An LLM
  can be plugged in later behind the same interface; if it fails or costs too much, the rules remain.
- **Hosting:** one small server (FastAPI + SQLite) or any container host. The app works offline and
  syncs later, so a server outage does not stop a worker from recording.

## 7. Launch plan
1. Partner with one construction-workers' union or NGO in one city; onboard at labour chowks and
   sites with a 2-minute in-person demo.
2. Workers onboard each other: share the app link on WhatsApp; the avatar and spoken setup take a
   minute.
3. Help desks: union volunteers use the complaint letter and proof-of-days statement in wage
   disputes and welfare registration camps.
4. Grow city by city through unions and welfare-board camps; add languages to voice understanding
   in the order users ask for them.

## 8. Business model
Free for workers. Revenue from organisations that serve them: unions/NGOs (case dashboards for wage
disputes), welfare boards and CSR programmes (verified days-worked records). Later, optional premium
listings when the job marketplace is added.

## 9. Ask / next steps
Pilot partner, field testing of voice in more dialects, accounts and data export for help desks.
