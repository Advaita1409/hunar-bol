// Browser speech helpers. Chrome supports SpeechRecognition with no key.
// Returns null where unsupported (Firefox, some iOS), so the UI shows the typed fallback.

export type Recognizer = {
  start: () => void;
  stop: () => void;
  onresult: ((text: string, isFinal: boolean) => void) | null;
  onend: (() => void) | null;
};

export function createRecognizer(lang = "hi-IN"): Recognizer | null {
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
  };
  rec.onresult = (e) => {
    const last = e.results[e.results.length - 1];
    wrapper.onresult?.(last[0].transcript, last.isFinal);
  };
  rec.onend = () => wrapper.onend?.();
  return wrapper;
}

export function speak(text: string, lang = "hi-IN") {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = 0.95;
  window.speechSynthesis.speak(u);
}
