"""Settings read from the environment. Every value has a safe default, so the API starts with no .env file."""
import os
from dataclasses import dataclass
from pathlib import Path


def _load_dotenv() -> None:
    """Reads KEY=value lines from the project's .env (if any) without overriding real env vars.
    Lets a local run pick up SARVAM_API_KEY the same way docker compose does."""
    if os.getenv("HUNARBOL_NO_DOTENV"):
        return
    root = Path(__file__).resolve().parents[2]
    for f in (root / ".env", root / "backend" / ".env"):
        if not f.is_file():
            continue
        for line in f.read_text().splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


_load_dotenv()


def _database_url() -> str:
    """DATABASE_URL, else the pooled URL from Vercel's Supabase integration: POSTGRES_URL, or
    <PREFIX>_POSTGRES_URL when a custom prefix was chosen during setup."""
    if os.getenv("DATABASE_URL"):
        return os.environ["DATABASE_URL"].strip()
    if os.getenv("POSTGRES_URL"):
        return os.environ["POSTGRES_URL"].strip()
    for k, v in sorted(os.environ.items()):
        if k.endswith("_POSTGRES_URL") and v.startswith("postgres"):
            return v.strip()
    return ""


@dataclass(frozen=True)
class Settings:
    db_path: str
    database_url: str
    db_schema: str
    session_secret: str
    cookie_secure: bool
    ai_api_key: str
    ai_base_url: str
    ai_model: str
    ai_api_version: str
    # Sarvam AI powers speech-to-text and text-to-speech. Without a key the voice endpoints
    # answer 503 "key not set" and the app keeps using the browser's own speech engine.
    gemini_api_key: str
    sms_provider: str
    twilio_sid: str
    twilio_token: str
    twilio_from: str
    twilio_verify_sid: str
    allow_demo_otp: bool
    sarvam_api_key: str
    sarvam_base_url: str
    sarvam_stt_model: str
    sarvam_tts_model: str
    max_audio_bytes: int


def get_settings() -> Settings:
    return Settings(
        # On Vercel only /tmp is writable; without a database URL the API still starts (data is temporary).
        db_path=os.getenv("DB_PATH") or ("/tmp/hunarbol.db" if os.getenv("VERCEL") else "data/hunarbol.db"),
        # PostgreSQL (Supabase in Dev/Prod); empty means SQLite at DB_PATH.
        # DATABASE_URL, or the POSTGRES_URL that Vercel's Supabase integration injects (pooled).
        database_url=_database_url(),
        # Postgres schema for this environment ("dev" / "prod"), so Dev and Prod can share one
        # Supabase database without sharing tables. Empty = the default (public).
        db_schema=os.getenv("DB_SCHEMA", "").strip().lower(),
        session_secret=os.getenv("SESSION_SECRET", ""),
        cookie_secure=os.getenv("COOKIE_SECURE", "").lower() in ("1", "true", "yes"),
        # Optional language model for understanding speech (OpenAI or Azure OpenAI compatible).
        ai_api_key=os.getenv("AI_API_KEY", "").strip(),
        ai_base_url=os.getenv("AI_BASE_URL", "https://api.openai.com/v1").rstrip("/"),
        ai_model=os.getenv("AI_MODEL", "gpt-4o-mini"),
        ai_api_version=os.getenv("AI_API_VERSION", ""),
        # Google AI Studio key: speech to text, text to speech and understanding. Preferred over Sarvam.
        gemini_api_key=os.getenv("GEMINI_API_KEY", "").strip(),
        # OTP delivery. Empty = demo mode (the code is shown on screen).
        sms_provider=os.getenv("SMS_PROVIDER", "").strip().lower(),
        twilio_sid=os.getenv("TWILIO_ACCOUNT_SID", "").strip(),
        twilio_token=os.getenv("TWILIO_AUTH_TOKEN", "").strip(),
        twilio_from=os.getenv("TWILIO_FROM", "").strip(),
        # Twilio Verify service (VA…): Twilio creates, sends and checks the code (recommended).
        twilio_verify_sid=os.getenv("TWILIO_VERIFY_SID", "").strip(),
        # On-screen codes when no SMS provider is set (local/Docker demos). Set false in production.
        allow_demo_otp=os.getenv("ALLOW_DEMO_OTP", "true").strip().lower() not in ("0", "false", "no"),
        sarvam_api_key=os.getenv("SARVAM_API_KEY", "").strip(),
        sarvam_base_url=os.getenv("SARVAM_BASE_URL", "https://api.sarvam.ai"),
        sarvam_stt_model=os.getenv("SARVAM_STT_MODEL", "saaras:v3"),
        sarvam_tts_model=os.getenv("SARVAM_TTS_MODEL", "bulbul:v3"),
        max_audio_bytes=int(os.getenv("MAX_AUDIO_BYTES", str(10 * 1024 * 1024))),
    )
