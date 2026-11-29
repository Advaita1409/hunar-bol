from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile

from app.config import Settings, get_settings
from app.schemas import TtsIn
from app.services import sarvam

router = APIRouter(prefix="/api/voice", tags=["voice"])

KEY_NOT_SET = "Sarvam API key not set. The app uses the browser's speech engine instead."
MODES = {"transcribe", "translit", "codemix", "verbatim", "translate"}
LANGS = {"hi-IN", "en-IN", "bn-IN", "mr-IN", "te-IN", "ta-IN", "gu-IN", "kn-IN", "ml-IN", "od-IN", "pa-IN"}


@router.get("/status")
def status(s: Settings = Depends(get_settings)):
    """Lets the app decide between Sarvam and the browser's built-in speech engine."""
    return {
        "provider": "sarvam" if s.sarvam_api_key else "browser",
        "sarvam_configured": bool(s.sarvam_api_key),
        "stt_model": s.sarvam_stt_model,
        "tts_model": s.sarvam_tts_model,
        "languages": sorted(LANGS),
    }


def _err(e: Exception):
    if isinstance(e, sarvam.SarvamNotConfigured):
        raise HTTPException(status_code=503, detail=KEY_NOT_SET)
    if isinstance(e, sarvam.SarvamError):
        # Say what went wrong in words; the app falls back to the browser's voice either way.
        reason = {401: "Sarvam key is invalid", 403: "Sarvam key is not allowed to use this API",
                  402: "Sarvam account has no credits", 429: "Sarvam rate limit reached, try again shortly"}.get(e.status)
        raise HTTPException(status_code=503 if e.status in (401, 402, 403, 429) else 502, detail=reason or f"Sarvam error {e.status}")
    raise e


@router.post("/stt")
async def speech_to_text(
    audio: UploadFile = File(...),
    lang: str | None = Form(default=None),
    mode: str = Form(default="transcribe"),
    s: Settings = Depends(get_settings),
):
    # translit returns Hindi in Latin letters (Hinglish), which the app's parser reads best.
    if mode not in MODES:
        raise HTTPException(status_code=400, detail="unsupported mode")
    if lang and lang not in LANGS:
        raise HTTPException(status_code=400, detail="unsupported language")
    data = await audio.read()
    if not data:
        raise HTTPException(status_code=400, detail="empty audio")
    if len(data) > s.max_audio_bytes:
        raise HTTPException(status_code=413, detail="audio too large")
    try:
        return await sarvam.transcribe(s, data, audio.filename or "audio.webm", audio.content_type or "audio/webm", lang, mode)
    except Exception as e:  # noqa: BLE001 - mapped to HTTP errors
        _err(e)


@router.post("/tts")
async def text_to_speech(body: TtsIn, s: Settings = Depends(get_settings)):
    if body.lang not in LANGS:
        raise HTTPException(status_code=400, detail="unsupported language")
    try:
        return await sarvam.speak(s, body.text, body.lang)
    except Exception as e:  # noqa: BLE001
        _err(e)
