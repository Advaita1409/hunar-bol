# Hunar Bol: pitch deck text

## 1. Hunar Bol
Apna kaam bolo, hisaab rakho. A voice-first work platform for India's tradespeople: find work and
keep a wage record by speaking, in your own language.

## 2. Problem
- Daily-wage workers agree wages out loud and keep no record.
- Contractors short-pay or delay; with no record the worker cannot prove what is owed.
- Welfare boards ask for proof of days worked; the worker has none.
- Finding a reliable plumber or electrician, or finding the next job as one, still runs on word of
  mouth and phone calls; job apps need typing, reading and English menus.

## 3. Solution
- Speak the day's work and payments in Hindi or Hinglish; every amount is read back and confirmed.
- Ask "Kitna baaki hai?" and hear the answer.
- One tap turns unpaid wages into a complaint letter for the Labour Office.
- Days worked become a signed statement for welfare-board registration.
- Customers post a job by voice ("Kal subah Janakpuri mein electrician chahiye, paanch sau tak");
  the app asks for anything missing, matches workers by trade, area and rating, and the worker says
  "haan". The finished job's wage goes straight into the worker's record.
- One account, two roles: anyone can switch between "Main kaam karta hoon" and "Kaam karwana hai".
- A 3D avatar of your trade gives each worker an identity they own; Saathi answers by voice.

## 4. Who it is for
- Masons, painters, plumbers, electricians, carpenters and helpers: self-employed and contract
  workers in cities and towns, many of them migrants, on basic Android phones.
- India's unorganised workforce runs to hundreds of millions; e-Shram has about 30 crore
  registrations [check latest figure].
- Customers: urban and small-town households and shops that hire tradespeople for repairs.
- Pilot: 500 workers and the households in their neighbourhoods in one city, with a union or NGO partner.

## 5. How it works (demo)
Speak → read-back → "haan" → saved. Payment → confirm card. Dues → spoken answer. Complaint letter.
Proof of days. Avatar Studio. Saathi hands-free.

## 6. What it depends on
| Need | Default (free, no key) | Optional upgrade | If it gets costly or stops working |
|---|---|---|---|
| Speech to text | Browser speech recognition | Sarvam AI (Indic); Azure AI Speech planned as second provider | Falls back to the browser; typing always available |
| Voice replies | Browser speech synthesis (male/female) | Sarvam bulbul | Falls back to the browser; replies also shown as text |
| Understanding speech | Our own rules parser (Hindi, Hinglish, English) | Azure OpenAI / OpenAI small model | Automatic fallback to rules on any error |
| Hosting | Docker on any machine (SQLite) | Railway (API + PostgreSQL), Vercel (web) | Any container host works; the wage record keeps working offline |

We compared Azure Speech, OpenAI Realtime, Azure OpenAI, Deepgram and AssemblyAI. Indian-language
coverage and India data residency decide it: Sarvam + Azure Speech for voice, Azure OpenAI for
understanding, OpenAI Realtime later as an opt-in conversation mode.

## 7. Launch plan
1. Partner with one construction-workers' union or NGO in one city; onboard at labour chowks and
   sites with a 2-minute in-person demo.
2. Workers onboard each other: share the app link on WhatsApp; the avatar and spoken setup take a
   minute.
3. Help desks: union volunteers use the complaint letter and proof-of-days statement in wage
   disputes and welfare registration camps.
4. Seed the customer side in the same neighbourhoods: RWAs, shops and housing societies near the
   pilot workers post jobs by voice; every finished job adds a rating and a wage record.
5. Grow city by city through unions and welfare-board camps; add languages to voice understanding
   in the order users ask for them.

## 8. Business model
Free for workers. Revenue from organisations that serve them: unions/NGOs (case dashboards for wage
disputes), welfare boards and CSR programmes (verified days-worked records). Later, a small
fee on jobs booked through the marketplace, paid by the customer.

## 9. Ask / next steps
Pilot partner, field testing of voice in more dialects, accounts and data export for help desks.
