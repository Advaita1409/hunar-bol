// Speech in and out.
//
// The default engine is the browser's own: SpeechRecognition to listen and speechSynthesis to talk.
// It needs no key and no server. Sarvam AI (through /api/voice/*) is an optional engine the worker
// can switch on in Settings when the server has a key. Other engines (OpenAI, Azure, ElevenLabs...)
// slot in the same way: implement a Recognizer and a speak function, nothing in the UI changes.
// If nothing can listen, the UI shows the typed fallback.

import { readPrefs } from "@/lib/prefs";

export type Recognizer = {
  start: () => void;
  stop: () => void;
  onresult: ((text: string, isFinal: boolean) => void) | null;
  onend: (() => void) | null;
  /** Called with true while recorded audio is being turned into text (Sarvam only). */
  onbusy: ((busy: boolean) => void) | null;
  /** Called when listening fails, e.g. the microphone was blocked or the network dropped. */
  onerror: ((reason: string) => void) | null;
  engine: "sarvam" | "browser";
};

export type VoiceStatus = { provider: "gemini" | "sarvam" | "browser"; sarvam_configured: boolean; cloud_configured?: boolean };

let statusPromise: Promise<VoiceStatus> | null = null;
// When the cloud voice fails (busy, offline, no credits), use the phone's own engine for a while.
let cloudDownUntil = 0;
export function markCloudDown(ms = 5 * 60_000) {
  cloudDownUntil = Date.now() + ms;
}
const cloudUsable = () => Date.now() > cloudDownUntil;

/** Asks the API once per page load whether Sarvam is set up. */
export function voiceStatus(): Promise<VoiceStatus> {
  if (!statusPromise) {
    statusPromise = fetch("/api/voice/status")
      .then((r) => (r.ok ? (r.json() as Promise<VoiceStatus>) : Promise.reject(new Error(String(r.status)))))
      .catch(() => ({ provider: "browser", sarvam_configured: false }) as VoiceStatus);
  }
  return statusPromise;
}

export function browserCanListen(): boolean {
  if (typeof window === "undefined") return false;
  const W = window as unknown as Record<string, unknown>;
  return Boolean(W.SpeechRecognition ?? W.webkitSpeechRecognition);
}

export function canRecord(): boolean {
  return typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}

/** Picks Sarvam when the server has a key and the browser can record; otherwise the browser engine. */
/** Reliability first: "auto" uses the phone's own recogniser (instant, streams words as you speak)
 *  and only records for the server's AI when the phone can't listen (iPhone Safari, some WebViews).
 *  "cloud" always uses the server; "browser" never does. */
export async function createBestRecognizer(lang: string, mode = "transcribe"): Promise<Recognizer | null> {
  const pref = readPrefs().voiceProvider;
  if (pref === "cloud") {
    const st = await voiceStatus();
    if (st.sarvam_configured && canRecord()) return createSarvamRecognizer(lang, mode);
  }
  const local = createBrowserRecognizer(lang);
  if (local) return local;
  if (pref !== "browser" && canRecord() && (await voiceStatus()).sarvam_configured) return createSarvamRecognizer(lang, mode);
  return null;
}

export function createBrowserRecognizer(lang = "hi-IN"): Recognizer | null {
  if (typeof window === "undefined") return null;
  const W = window as unknown as Record<string, unknown>;
  const Ctor = (W.SpeechRecognition ?? W.webkitSpeechRecognition) as
    | (new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        start: () => void;
        stop: () => void;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
        onend: (() => void) | null;
        onerror: ((e: { error: string }) => void) | null;
      })
    | undefined;
  if (!Ctor) return null;

  const rec = new Ctor();
  rec.lang = lang;
  rec.interimResults = true;
  rec.continuous = false;

  const wrapper: Recognizer = {
    start: () => rec.start(),
    stop: () => rec.stop(),
    onresult: null,
    onend: null,
    onbusy: null,
    onerror: null,
    engine: "browser",
  };
  rec.onresult = (e) => {
    const last = e.results[e.results.length - 1];
    wrapper.onresult?.(last[0].transcript, last.isFinal);
  };
  rec.onerror = (e) => wrapper.onerror?.(e.error);
  rec.onend = () => wrapper.onend?.();
  return wrapper;
}

const MAX_MS = 30_000; // never record longer than 30 seconds
const SILENCE_MS = 2_000; // stop after 2 seconds of quiet once the person has spoken
const SILENCE_LEVEL = 0.015;

/** Records with MediaRecorder, stops on silence or after 30 s, and sends the audio to Sarvam. */
export function createSarvamRecognizer(lang: string, mode = "transcribe"): Recognizer {
  let recorder: MediaRecorder | null = null;
  let stream: MediaStream | null = null;
  let ctx: AudioContext | null = null;
  let timers: number[] = [];
  let raf = 0;

  const wrapper: Recognizer = {
    start: () => void begin(),
    stop: () => {
      if (recorder?.state === "recording") recorder.stop();
    },
    onresult: null,
    onend: null,
    onbusy: null,
    onerror: null,
    engine: "sarvam",
  };

  function cleanup() {
    timers.forEach((t) => window.clearTimeout(t));
    timers = [];
    cancelAnimationFrame(raf);
    stream?.getTracks().forEach((t) => t.stop());
    void ctx?.close();
    stream = null;
    ctx = null;
  }

  async function begin() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      wrapper.onerror?.("not-allowed");
      wrapper.onend?.();
      return;
    }
    const chunks: Blob[] = [];
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.onstop = async () => {
      cleanup();
      const blob = new Blob(chunks, { type: recorder?.mimeType || "audio/webm" });
      if (blob.size < 1200) {
        wrapper.onend?.();
        return;
      }
      wrapper.onbusy?.(true);
      try {
        const form = new FormData();
        form.append("audio", blob, blob.type.includes("mp4") ? "speech.mp4" : "speech.webm");
        form.append("lang", lang);
        form.append("mode", mode);
        const r = await fetch("/api/voice/stt", { method: "POST", body: form, signal: AbortSignal.timeout(25_000) });
        if (!r.ok) {
          if (r.status >= 500) markCloudDown();
          throw new Error(String(r.status));
        }
        const { transcript } = (await r.json()) as { transcript: string };
        if (transcript?.trim()) wrapper.onresult?.(transcript.trim(), true);
      } catch {
        wrapper.onerror?.("network");
      } finally {
        wrapper.onbusy?.(false);
        wrapper.onend?.();
      }
    };
    recorder.start(250);
    timers.push(window.setTimeout(() => wrapper.stop(), MAX_MS));
    watchSilence(stream);
  }

  // Ends the recording on its own once the person stops talking.
  function watchSilence(s: MediaStream) {
    try {
      ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      ctx.createMediaStreamSource(s).connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      let spoke = false;
      let quietSince = 0;
      const tick = () => {
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (const v of buf) sum += v * v;
        const level = Math.sqrt(sum / buf.length);
        const now = performance.now();
        if (level > SILENCE_LEVEL) {
          spoke = true;
          quietSince = 0;
        } else if (spoke) {
          quietSince ||= now;
          if (now - quietSince > SILENCE_MS) return wrapper.stop();
        }
        raf = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      /* no silence detection; the 30 s limit and the stop button still work */
    }
  }

  return wrapper;
}


// Browsers do not say whether a voice is male or female, so match on well-known voice names.
const FEMALE = /female|woman|zira|susan|samantha|victoria|karen|moira|tessa|fiona|veena|lekha|heera|kalpana|swara|neerja|aditi|raveena|priya|google हिन्दी|google uk english female|google us english/i;
const MALE = /\bmale\b|\bman\b|david|daniel|alex|fred|rishi|hemant|ravi|prabhat|madhur|aaron|arthur|google uk english male/i;

export type VoiceGender = "female" | "male";

export function availableVoices(): SpeechSynthesisVoice[] {
  return typeof window !== "undefined" && window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
}

/** Best browser voice for a language and gender, plus a pitch tweak when no matching voice exists. */
export function pickVoice(lang: string, gender: VoiceGender, text = ""): { voice: SpeechSynthesisVoice | null; pitch: number; exact?: boolean } {
  const all = availableVoices();
  // Hinglish (Hindi in Latin letters) reads well with an Indian-English voice, which widens the choice
  // when the phone has no Hindi voice of the wanted gender.
  const latinOnly = text !== "" && !/[^\u0000-\u024F\s₹.,!?'"…-]/.test(text);
  const base = lang.split("-")[0];
  const sameLang = all.filter((v) => v.lang.replace("_", "-").toLowerCase().startsWith(base));
  const pool = sameLang.length ? sameLang : all.filter((v) => v.lang.toLowerCase().startsWith("en-in")).concat(all);
  const want = gender === "male" ? MALE : FEMALE;
  const avoid = gender === "male" ? FEMALE : MALE;
  const exact = pool.find((v) => want.test(v.name) && !avoid.test(v.name));
  if (exact) return { voice: exact, pitch: 1, exact: true };
  if (latinOnly) {
    const indianEnglish = all.find((v) => v.lang.replace("_", "-").toLowerCase() === "en-in" && want.test(v.name) && !avoid.test(v.name));
    if (indianEnglish) return { voice: indianEnglish, pitch: 1, exact: true };
  }
  const neutral = pool.find((v) => !avoid.test(v.name)) ?? pool[0] ?? null;
  // No voice of that gender for this language: shift the pitch so the choice is still audible.
  return { voice: neutral, pitch: gender === "male" ? 0.78 : 1.12 };
}

let currentAudio: HTMLAudioElement | null = null;

/** Stops any reply being spoken (used when the worker starts talking). */
export function stopSpeaking() {
  if (typeof window === "undefined") return;
  window.speechSynthesis?.cancel();
  currentAudio?.pause();
}

/** Speaks a reply with the chosen engine and voice. Resolves when speaking ends. */
export async function speak(text: string, lang = "hi-IN"): Promise<void> {
  if (typeof window === "undefined") return;
  stopSpeaking();
  const prefs = readPrefs();
  // "auto": the phone's own voice when it has one for this language (instant, offline-safe);
  // the server's AI voice when it doesn't, or always when "cloud" is chosen.
  // Same gender for the whole session: use the phone voice only if it truly matches the chosen
  // gender; otherwise the server's voice (Gemini female "Kore" / male "Charon").
  const phoneHasVoice = typeof window !== "undefined" && !!window.speechSynthesis && !!pickVoice(lang, prefs.voiceGender, text).exact;
  const useCloud = prefs.voiceProvider === "cloud" || (prefs.voiceProvider === "auto" && !phoneHasVoice);
  if (useCloud && cloudUsable()) {
    const st = await voiceStatus();
    if (st.sarvam_configured) {
      try {
        const r = await fetch("/api/voice/tts", {
          signal: AbortSignal.timeout(10_000),
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: text.slice(0, 500), lang, voice: prefs.voiceGender }),
        });
        if (!r.ok) {
          if (r.status >= 500) markCloudDown();
          throw new Error(String(r.status));
        }
        const { audio_base64 } = (await r.json()) as { audio_base64: string };
        if (!audio_base64) throw new Error("empty audio");
        const bytes = Uint8Array.from(atob(audio_base64), (c) => c.charCodeAt(0));
        const url = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
        currentAudio = new Audio(url);
        await new Promise<void>((resolve) => {
          currentAudio!.onended = () => {
            URL.revokeObjectURL(url);
            resolve();
          };
          currentAudio!.play().catch(() => resolve());
        });
        return;
      } catch {
        /* fall through to the browser voice */
      }
    }
  }
  if (!window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = 0.95;
  const { voice, pitch } = pickVoice(lang, prefs.voiceGender, text);
  if (voice) u.voice = voice;
  u.pitch = pitch;
  await new Promise<void>((resolve) => {
    u.onend = () => resolve();
    u.onerror = () => resolve();
    window.speechSynthesis.speak(u);
  });
}
