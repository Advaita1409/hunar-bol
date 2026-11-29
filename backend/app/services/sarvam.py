"""Thin client for Sarvam AI's speech APIs (https://docs.sarvam.ai).

Speech-to-text: POST /speech-to-text, multipart audio, model saaras:v3.
Text-to-speech: POST /text-to-speech, JSON, model bulbul:v3; returns base64 WAV audio.
Both authenticate with the `api-subscription-key` header.
"""
import httpx

from app.config import Settings


class SarvamNotConfigured(Exception):
    pass


class SarvamError(Exception):
    def __init__(self, status: int, detail: str):
        super().__init__(detail)
        self.status = status
        self.detail = detail


def _headers(s: Settings) -> dict[str, str]:
    if not s.sarvam_api_key:
        raise SarvamNotConfigured()
    return {"api-subscription-key": s.sarvam_api_key}


async def transcribe(s: Settings, audio: bytes, filename: str, content_type: str, lang: str | None, mode: str = "transcribe") -> dict:
    data = {"model": s.sarvam_stt_model, "mode": mode}
    if lang:
        data["language_code"] = lang
    async with httpx.AsyncClient(base_url=s.sarvam_base_url, timeout=30) as client:
        r = await client.post(
            "/speech-to-text",
            headers=_headers(s),
            data=data,
            files={"file": (filename, audio, content_type)},
        )
    if r.status_code >= 400:
        raise SarvamError(r.status_code, r.text[:300])
    body = r.json()
    return {"transcript": body.get("transcript", ""), "language": body.get("language_code") or lang}


async def speak(s: Settings, text: str, lang: str) -> dict:
    async with httpx.AsyncClient(base_url=s.sarvam_base_url, timeout=30) as client:
        r = await client.post(
            "/text-to-speech",
            headers=_headers(s),
            json={"text": text, "target_language_code": lang, "model": s.sarvam_tts_model},
        )
    if r.status_code >= 400:
        raise SarvamError(r.status_code, r.text[:300])
    audios = r.json().get("audios") or []
    return {"audio_base64": audios[0] if audios else "", "format": "wav"}
