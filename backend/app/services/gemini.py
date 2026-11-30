"""Google Gemini (AI Studio) for speech to text, text to speech and understanding.

Server-side only: the key never reaches the browser. Off unless GEMINI_API_KEY is set; every caller
falls back (browser speech, rules parser) on any error, so the app never depends on it.
"""
import base64
import io
import json
import struct

import httpx

from app.config import Settings

BASE = "https://generativelanguage.googleapis.com/v1beta/models"
# Tried in order: an overloaded or unavailable model falls through to the next.
TEXT_MODELS = ("gemini-2.5-flash", "gemini-flash-lite-latest", "gemini-flash-latest")
TTS_MODEL = "gemini-2.5-flash-preview-tts"
VOICES = {"female": "Kore", "male": "Charon"}
LANG_NAMES = {
    "hi-IN": "Hindi", "en-IN": "Indian English", "bn-IN": "Bengali", "mr-IN": "Marathi", "te-IN": "Telugu",
    "ta-IN": "Tamil", "gu-IN": "Gujarati", "kn-IN": "Kannada", "ml-IN": "Malayalam", "od-IN": "Odia", "pa-IN": "Punjabi",
}


class GeminiNotConfigured(Exception):
    pass


class GeminiError(Exception):
    def __init__(self, status: int, detail: str):
        super().__init__(detail)
        self.status = status
        self.detail = detail


def configured(s: Settings) -> bool:
    return bool(s.gemini_api_key)


async def _generate(s: Settings, models: tuple[str, ...], payload: dict, timeout: float = 30) -> dict:
    if not s.gemini_api_key:
        raise GeminiNotConfigured()
    last: GeminiError | None = None
    async with httpx.AsyncClient(timeout=timeout) as client:
        for m in models:
            try:
                r = await client.post(f"{BASE}/{m}:generateContent", headers={"x-goog-api-key": s.gemini_api_key}, json=payload)
            except httpx.HTTPError as e:  # timeout or network: try the next model
                last = GeminiError(503, f"{m}: {type(e).__name__}")
                continue
            if r.status_code < 400:
                return r.json()
            last = GeminiError(r.status_code, r.text[:300])
            if r.status_code not in (404, 429, 500, 503):
                break  # auth or request problems won't be fixed by another model
    raise last or GeminiError(500, "no model answered")


def _text(body: dict) -> str:
    parts = (body.get("candidates") or [{}])[0].get("content", {}).get("parts", [])
    return "".join(p.get("text", "") for p in parts).strip()


async def transcribe(s: Settings, audio: bytes, content_type: str, lang: str | None, mode: str = "transcribe") -> dict:
    name = LANG_NAMES.get(lang or "", "the speaker's language")
    script = (
        "Write it in Latin letters the way Indians type Hinglish (e.g. 'kal Rohini mein plumber chahiye')."
        if mode == "translit"
        else "Write Hindi and other Indian languages in their own script."
    )
    prompt = (
        f"Transcribe this audio exactly as spoken. The speaker is most likely using {name} (code-mixing with "
        f"English is common). {script} Output only the words, nothing else."
    )
    body = await _generate(
        s,
        TEXT_MODELS,
        {"contents": [{"parts": [{"text": prompt}, {"inline_data": {"mime_type": content_type or "audio/webm", "data": base64.b64encode(audio).decode()}}]}]},
        timeout=15,
    )
    return {"transcript": _text(body), "language": lang}


def _wav(pcm: bytes, rate: int = 24000) -> bytes:
    buf = io.BytesIO()
    buf.write(b"RIFF" + struct.pack("<I", 36 + len(pcm)) + b"WAVEfmt ")
    buf.write(struct.pack("<IHHIIHH", 16, 1, 1, rate, rate * 2, 2, 16))
    buf.write(b"data" + struct.pack("<I", len(pcm)) + pcm)
    return buf.getvalue()


async def speak(s: Settings, text: str, lang: str, gender: str = "female") -> dict:
    body = await _generate(
        s,
        (TTS_MODEL,),
        {
            "contents": [{"parts": [{"text": f"Say warmly and clearly in {LANG_NAMES.get(lang, 'Hindi')}: {text}"}]}],
            "generationConfig": {
                "responseModalities": ["AUDIO"],
                "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": VOICES.get(gender, "Kore")}}},
            },
        },
        timeout=45,
    )
    parts = (body.get("candidates") or [{}])[0].get("content", {}).get("parts", [])
    data = next((p["inlineData"]["data"] for p in parts if "inlineData" in p), "")
    if not data:
        raise GeminiError(502, "no audio returned")
    return {"audio_base64": base64.b64encode(_wav(base64.b64decode(data))).decode(), "format": "wav"}


def extract_json(s: Settings, system: str, user: str) -> dict:
    """Synchronous JSON extraction for the understanding endpoint."""
    if not s.gemini_api_key:
        raise GeminiNotConfigured()
    payload = {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": [{"parts": [{"text": user}]}],
        "generationConfig": {"temperature": 0, "responseMimeType": "application/json"},
    }
    last = None
    # Two quick tries (8 s each) at most, then the caller falls back to the rules: a demo never hangs.
    with httpx.Client(timeout=8) as client:
        for m in TEXT_MODELS[:2]:
            try:
                r = client.post(f"{BASE}/{m}:generateContent", headers={"x-goog-api-key": s.gemini_api_key}, json=payload)
            except httpx.HTTPError as e:
                last = GeminiError(503, f"{m}: {type(e).__name__}")
                continue
            if r.status_code < 400:
                return json.loads(_text(r.json()) or "{}")
            last = GeminiError(r.status_code, r.text[:300])
            if r.status_code not in (404, 429, 500, 503):
                break
    raise last or GeminiError(500, "no model answered")


def rewrite(s: Settings, instruction: str, text: str) -> str:
    """Short synchronous text rewrite (e.g. any Indian language → Hinglish for the on-phone parser)."""
    if not s.gemini_api_key:
        raise GeminiNotConfigured()
    payload = {"systemInstruction": {"parts": [{"text": instruction}]}, "contents": [{"parts": [{"text": text}]}], "generationConfig": {"temperature": 0}}
    last = None
    with httpx.Client(timeout=8) as client:
        for m in TEXT_MODELS[:2]:
            try:
                r = client.post(f"{BASE}/{m}:generateContent", headers={"x-goog-api-key": s.gemini_api_key}, json=payload)
            except httpx.HTTPError as e:
                last = GeminiError(503, f"{m}: {type(e).__name__}")
                continue
            if r.status_code < 400:
                return _text(r.json())
            last = GeminiError(r.status_code, r.text[:300])
            if r.status_code not in (404, 429, 500, 503):
                break
    raise last or GeminiError(500, "no model answered")
