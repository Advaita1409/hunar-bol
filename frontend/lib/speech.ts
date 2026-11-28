// Speech in and out.
//
// Two engines, chosen at runtime:
// - Sarvam AI through our API (/api/voice/*) when the server has a SARVAM_API_KEY. Works in any
//   browser that can record audio, and covers every Indian language the app offers.
// - The browser's own engine (Chrome's SpeechRecognition and speechSynthesis) otherwise.
// If neither can listen, the UI shows the typed fallback.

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

export type VoiceStatus = { provider: "sarvam" | "browser"; sarvam_configured: boolean };

let statusPromise: Promise<VoiceStatus> | null = null;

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
export async function createBestRecognizer(lang: string, mode = "transcribe"): Promise<Recognizer | null> {
  const st = await voiceStatus();
  if (st.sarvam_configured && canRecord()) return createSarvamRecognizer(lang, mode);
  return createBrowserRecognizer(lang);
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
        const r = await fetch("/api/voice/stt", { method: "POST", body: form });
        if (!r.ok) throw new Error(String(r.status));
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

let currentAudio: HTMLAudioElement | null = null;

/** Speaks a reply: Sarvam's voice when configured, else the browser's. */
export async function speak(text: string, lang = "hi-IN") {
  if (typeof window === "undefined") return;
  window.speechSynthesis?.cancel();
  currentAudio?.pause();
  const st = await voiceStatus();
  if (st.sarvam_configured) {
    try {
      const r = await fetch("/api/voice/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.slice(0, 500), lang }),
      });
      if (!r.ok) throw new Error(String(r.status));
      const { audio_base64 } = (await r.json()) as { audio_base64: string };
      if (!audio_base64) throw new Error("empty audio");
      const bytes = Uint8Array.from(atob(audio_base64), (c) => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
      currentAudio = new Audio(url);
      currentAudio.onended = () => URL.revokeObjectURL(url);
      await currentAudio.play();
      return;
    } catch {
      /* fall through to the browser voice */
    }
  }
  if (!window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = 0.95;
  window.speechSynthesis.speak(u);
}
