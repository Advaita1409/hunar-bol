"""Sends OTP codes. Provider chosen by SMS_PROVIDER; without one the API runs in demo mode and
returns the code to the screen (clearly labelled), so the app works with no keys.

Add a provider by writing send_<name>(phone, text) and listing it in PROVIDERS.
"""
import logging

import httpx

from app.config import get_settings

log = logging.getLogger("hunarbol")


def send_twilio(phone: str, text: str) -> None:
    s = get_settings()
    r = httpx.post(
        f"https://api.twilio.com/2010-04-01/Accounts/{s.twilio_sid}/Messages.json",
        auth=(s.twilio_sid, s.twilio_token),
        data={"To": f"+91{phone}", "From": s.twilio_from, "Body": text},
        timeout=10,
    )
    r.raise_for_status()


PROVIDERS = {"twilio": send_twilio}


def provider() -> str | None:
    p = get_settings().sms_provider
    return p if p in PROVIDERS else None


def send_otp(phone: str, code: str) -> bool:
    """True when an SMS was sent; False means demo mode (caller shows the code)."""
    p = provider()
    if not p:
        return False
    PROVIDERS[p](phone, f"{code} is your Hunar Bol code. It expires in 5 minutes. Do not share it.")
    return True
