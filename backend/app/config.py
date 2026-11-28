"""Settings read from the environment. Every value has a safe default, so the API starts with no .env file."""
import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    db_path: str
    # Sarvam AI powers speech-to-text and text-to-speech. Without a key the voice endpoints
    # answer 503 "key not set" and the app keeps using the browser's own speech engine.
    sarvam_api_key: str
    sarvam_base_url: str
    sarvam_stt_model: str
    sarvam_tts_model: str
    max_audio_bytes: int


def get_settings() -> Settings:
    return Settings(
        db_path=os.getenv("DB_PATH", "data/hunarbol.db"),
        sarvam_api_key=os.getenv("SARVAM_API_KEY", "").strip(),
        sarvam_base_url=os.getenv("SARVAM_BASE_URL", "https://api.sarvam.ai"),
        sarvam_stt_model=os.getenv("SARVAM_STT_MODEL", "saaras:v3"),
        sarvam_tts_model=os.getenv("SARVAM_TTS_MODEL", "bulbul:v3"),
        max_audio_bytes=int(os.getenv("MAX_AUDIO_BYTES", str(10 * 1024 * 1024))),
    )
