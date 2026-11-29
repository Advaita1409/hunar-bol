# AI and voice architecture

## 1. Goals

1. Every main task can be done by speaking, in the person's language (Devanagari Hindi, Hinglish,
   English first; 7 more Indian languages in the UI).
2. Understand natural speech ("kal subah Janakpuri mein bijli wala chahiye, paanch sau tak"),
   keep context across turns, ask **one** clarifying question when something is missing, read the
   result back, act on "haan".
3. Reply in a natural voice (male or female, the person's choice).
4. **Work with no keys and no paid service** (Round 2 rule, and resilience): every AI piece has a
   free fallback, and a provider failure never blocks the user.

## 2. Pipeline

```
 mic ──► STT ──► text ──► Understanding (NLU) ──► fields + missing[] ──► Dialogue policy ──► reply text ──► TTS ──► speaker
         │                 │                                              │
         │ browser (free)  │ rules parser (free, always on)               │ ask first missing field
         │ Sarvam (key)    │ LLM via OpenAI-compatible API (key)          │ or read back + "post?"
         │ Azure (planned) │ falls back to rules on any error             │ yes/no detection
```

| Stage | Where | Default (no key) | Upgrade (key set) |
|---|---|---|---|
| STT | `lib/speech.ts` `Recognizer` | Browser SpeechRecognition (Chrome/Android) | Sarvam `saaras:v3` via `/api/voice/stt` |
| NLU | `/api/ai/understand` | `services/nlu.py` rules (trade lexicon in Hinglish + Devanagari, area/time/budget patterns, number words) | `services/llm.py`: OpenAI or Azure OpenAI chat, JSON mode, temperature 0 |
| Dialogue | client (`VoiceJobComposer`, Saathi) + server question bank | one question per missing field, read-back, yes/no regex | same; LLM may phrase questions later |
| TTS | `lib/speech.ts speak()` | Browser speechSynthesis, voice picked by gender + language | Sarvam `bulbul:v3` via `/api/voice/tts` |

Context: the client sends `context` (fields known so far); the server merges new fields over it
and recomputes `missing`. No conversation text is stored server-side except the final transcript
saved with the job (the person sees it on the job card).

## 3. Prompting (LLM path)

System prompt asks for strict JSON `{trade ∈ fixed list | null, area, when ∈ today|tomorrow|day_after,
part_of_day, budget}` and forbids guessing. User message is `{lang, known, said}`. Output is
validated by key whitelist; unknown trades are dropped. Timeout 8 s. Errors are logged
(`llm_fallback`) and the rules result is used.

## 4. Provider comparison

Assessed for this product: Indian-language coverage, latency for a back-and-forth voice turn,
cost at scale, India data residency, and how hard it is to swap. Prices change often; the team
must re-check current price sheets before committing. This is a qualitative ranking.

| | Azure AI Speech | OpenAI Realtime | Azure OpenAI | Deepgram | AssemblyAI | Sarvam (integrated) |
|---|---|---|---|---|---|---|
| What it is | STT + neural TTS | speech-to-speech LLM | GPT models (NLU, replies) | STT (+ English-first TTS) | STT + audio intelligence | Indic STT, TTS, translation |
| Indian languages | Broad: Hindi and the major Indic languages for STT, neural voices for many | Good Hindi/Hinglish; weaker and less predictable for other Indic languages | Text understanding of Indic/Hinglish is good with current models | Hindi supported; limited other Indic coverage | Hindi in batch; limited streaming Indic support | Built for Indic: 10+ languages, Hinglish code-mixing |
| Latency | Streaming, low | Lowest end-to-end (one hop) | Text only; fast with small models | Very low streaming | Low streaming | Low; REST + streaming |
| Cost profile | Pay per audio hour; free tier | Highest per minute (audio tokens) | Pay per token; small models are cheap | Low per minute | Low per minute | Competitive, India pricing |
| India data residency | Yes (India regions) | No India region via OpenAI directly | Yes (India regions, subject to model availability) | No India region | No India region | India-hosted |
| Lock-in risk | Low (behind `Recognizer`) | High (whole loop in one vendor) | Low (OpenAI-compatible API) | Low | Low | Low |

### Recommendation

1. **Speech:** keep the **browser engine as the free default**, **Sarvam as the primary paid
   engine** for Indic STT/TTS (already integrated), and add **Azure AI Speech as the second
   provider** behind the same `Recognizer`/`speak` interface. That gives an India-hosted fallback
   if Sarvam has an outage or a price change.
2. **Understanding:** **rules first, Azure OpenAI small model second** (`AI_BASE_URL`,
   `AI_API_VERSION`, `AI_MODEL` = deployment name; already supported). India region for data
   residency; the plain OpenAI endpoint works with the same code for development.
3. **OpenAI Realtime:** not for the core flow now. It is the best "talk naturally" experience but
   the costliest, US-hosted, and puts the whole loop on one vendor. Pilot it later as an opt-in
   "conversation mode" for the provider-side assistant once unit economics are known.
4. **Deepgram / AssemblyAI:** not recommended as primary. Indic coverage is the deciding factor for
   this user base; both are strong for English and could serve an English-only segment.

### If a provider gets costly or stops working

| Event | What happens | Action |
|---|---|---|
| LLM down or key removed | `/api/ai/understand` returns `engine: "rules"`; flow unchanged | none needed; alert on `llm_fallback` rate |
| Sarvam down | `/api/voice/*` errors → client uses browser speech | switch `voiceProvider`, or route to Azure Speech |
| Cost spike | cap by per-user daily quota (planned), lower-cost model, more rules coverage | review monthly |
| Browser speech missing (iOS Safari, some WebViews) | typed fallback is always on screen | Sarvam/Azure STT via recorded audio |

## 5. Quality and safety

- Evaluation set (planned in TESTING.md): 200 real utterances per language with expected fields;
  track field accuracy and the number of clarifying turns.
- No personal data in prompts beyond what the user said for the job. Phone numbers and PINs are
  never sent to AI providers.
- LLM output cannot trigger an action directly: it only fills a form the person confirms.
- The assistant's replies come from a fixed question bank (no free-form generation), so there is
  no prompt-injection path to unsafe speech.
