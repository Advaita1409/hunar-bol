# Hunar Bol: concept

**Theme:** Livelihoods and small business.
**One line:** A worker speaks each day's work and each payment; Hunar Bol keeps the record, says what
is owed, and turns it into proof: a complaint when wages are not paid, and a count of days worked for
welfare registration.

## 1. The problem

India's daily-wage tradespeople (masons, painters, plumbers, electricians, carpenters, helpers) agree
their wage by word of mouth and keep no written record. A contractor can short-pay, delay, or
disappear before payday, and the worker has nothing to show. The same missing record blocks them from
welfare: construction workers' welfare boards ask for proof of days worked before registering a worker.

Existing tools (diaries, ledger apps, forms) assume typing and reading. Many of these workers read
little, are outdoors with dusty hands, and switch between Hindi and English mid-sentence. They already
settle wages out loud at the site; the record should be made the same way.

## 2. Who it is for

- **Primary:** self-employed and contract tradespeople in cities and towns, many of them migrants,
  using a basic Android phone with Chrome.
- **Scale:** India's informal workforce is in the hundreds of millions; the e-Shram portal for
  unorganised workers has about 30 crore registrations [check latest figure before quoting].
  A first pilot targets ~500 workers in one city.
- **Secondary:** unions, NGOs and labour-office staff who help workers file complaints and register.

## 3. The product

The main task, logging work, is done by speaking.

1. **Speak the day.** "Aaj Dwarka site pe aath ghante kaam kiya, aath sau rupaye, Sharma ji."
   The app reads every field back, with the amount as a number, and saves only on "haan".
   Any one field can be fixed by voice: "aath sau nahi, nau sau".
2. **Speak the payment.** "Sharma ji ne paanch sau diye." A payment card asks for a yes; if the
   name is unclear it asks "Kaun se thekedaar?" and offers the names on record. Payments settle the
   oldest unpaid days first.
3. **Ask.** "Kitna baaki hai?", "Is mahine kitna kamaya?" Saathi, the voice assistant, answers aloud.
4. **Act on the record.**
   - Unpaid wages become a complaint letter for the district Labour Office (Hindi or English),
     listing each unpaid day; print, WhatsApp or copy. The date of each complaint is kept.
   - "Proof of work days" counts days in the last 12 months against the usual 90-day requirement
     and prints a statement for the employer to sign.
5. **An identity, not a form.** Each worker builds a 3D avatar of their trade, with their own look,
   tools and personality. It is the face of their record across the app and makes the tool feel
   like theirs.

## 4. Why voice first

- The worker already agrees wages out loud; speaking the record is the same act.
- Hands are busy and dirty; a phone screen full of fields is the hardest step.
- Read-back closes the loop: every amount and name is heard and confirmed before it counts, which
  matters more than recognition accuracy.
- Typing remains available for every action, and the app works without a network.

## 5. Impact and how we would measure it

Four-week pilot against a comparison group that keeps no record (targets are our proposals, not
published benchmarks):

- 70% of pilot workers log work on at least four days a week by week three.
- 20% more wages recovered or disputed with a record than the comparison group.
- 80% of complaints filed within a day of a missed payday.
- Share of pilot workers who reach the welfare-board threshold and apply.

## 6. Risks

- Contractors may avoid workers who keep records. Mitigation: records stay private on the phone
  unless the worker chooses to share; the complaint is the worker's decision.
- Speech may mis-hear names and dialects. Mitigation: read-back and confirm on every amount and
  name; voice correction of single fields; typed fallback.
- Trust and privacy. Mitigation: data on the phone first, a random device id instead of an account,
  export and delete-all in Settings, no data sold or shared.
