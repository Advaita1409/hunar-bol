# UI/UX guidelines

## Who we design for

Tradespeople and households in India, many on low-cost Android phones, many more comfortable
speaking than typing, some new to smartphones, often outdoors in bright light, often in a hurry.

## Principles

1. **Voice first, never voice only.** Every main task starts from a big mic; every voice step has
   a visible typed/tap equivalent and an on-screen read-back before anything is saved.
2. **One question at a time.** When something is missing, ask for that one thing.
3. **Say it back, then act.** Confirmation by "haan" or one tap. Nothing irreversible without it.
4. **Your language, properly.** Hindi is Devanagari; Hinglish is a separate choice; English is
   plain English. Never mix scripts on one screen except proper nouns.
5. **Identity is visible.** The worker's avatar and name appear in the shell; the active persona
   is always shown and switchable in one tap.
6. **Calm, high contrast, big.** Body 16 px minimum, targets ≥ 44 px (primary actions 48 px+),
   contrast ≥ 4.5:1.

## Visual language

| Token | Use |
|---|---|
| Ink (`--foreground`, near-black warm) | text, dark panels, sidebar |
| Saffron (`bg-saffron`) | primary action, the mic orb, active persona in dark areas |
| Leaf (`text-leaf`, `bg-leaf`) | success, "matched because…", completed |
| Signal | warnings (no mic, offline) |
| Studio (`.studio`) | light clay backdrop behind avatars |

Type: Bricolage Grotesque for display (headings, big numbers), Geist for UI text, Geist Mono for
small labels (`.label-mono`). Surfaces: `surface-3d` (light) and `surface-3d-dark`; keys:
`key-3d` (physical press). Radius: 12–24 px. Icons: lucide by meaning via `<Icon name>`.

## Avatars (Round 3 polish direction)

Reference: clay-portrait grid. Soft, matte, rounded forms; warm skin tones with subtle subsurface
tint; simple flat-colour clothing per trade (helmet for mason, cap for electrician…); 3/4 head and
shoulders framing on a light studio backdrop with a soft floor shadow; friendly default expression.
Use the portrait thumbnail everywhere a person appears (shell, assistant, worker cards, chat).

## Layout

- Phone: top bar (wordmark, sync dot, inbox bell, menu), content column, bottom bar with four
  persona-specific tabs and the mic orb in the centre.
- Tablet/desktop: ink sidebar (nav, persona switch, identity card), header with the assistant key.
- Content max widths: reading column for forms, two-column grids for cards on md+.

## Components and patterns

| Pattern | Rule |
|---|---|
| Job card | localized heading "Trade · Area", status pill, date, budget, match reasons as leaf chips |
| Worker card | initial/portrait, name, trade · years · rate · jobs, star rating ("New" if none), Give job + Chat |
| Status pill | open = saffron, assigned = ink, done = leaf, closed/cancelled = muted |
| Empty state | mic tile + one sentence that tells the next voice action |
| Errors | the API's sentence in a red-tinted box with `role="alert"`; never a code |
| Toasts | short confirmations, also spoken when the action came from voice |

## Accessibility checklist

- Skip link; landmarks (`header`, `nav`, `main`, `footer`); `aria-current` on nav.
- Radio groups for persona, voice gender, "when"; `aria-pressed` on toggles.
- `aria-live="polite"` for transcripts, assistant replies, chat.
- Every input has a visible label; numeric inputs use `inputMode="numeric"`.
- Respect reduced motion for the avatar and orb animations.

## Copy

Short, spoken-style sentences. Address the person as "aap". Money as ₹ with Indian grouping.
Dates as "30 Nov 2026". Avoid jargon ("persona" is "Main kaam karta hoon / Kaam karwana hai").
