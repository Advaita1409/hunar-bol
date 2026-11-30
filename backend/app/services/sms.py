"""OTP delivery.

SMS_PROVIDER=twilio_verify (recommended): Twilio Verify sends the code and checks it, handling India's
SMS (DLT) rules. Needs TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SID.
SMS_PROVIDER=twilio: we create the code and send it as a plain SMS from TWILIO_FROM.
No provider: demo mode (the code is shown on screen) unless ALLOW_DEMO_OTP=false.
"""
import httpx

from app.config import get_settings


class SmsError(Exception):
    pass


def provider() -> str | None:
    s = get_settings()
    if s.sms_provider == "twilio_verify" and s.twilio_sid and s.twilio_token and s.twilio_verify_sid:
        return "twilio_verify"
    if s.sms_provider == "twilio" and s.twilio_sid and s.twilio_token and s.twilio_from:
        return "twilio"
    return None


def demo_allowed() -> bool:
    return provider() is None and get_settings().allow_demo_otp


def _auth():
    s = get_settings()
    return (s.twilio_sid, s.twilio_token)


def start(phone: str, code: str) -> None:
    """Send a code. With Twilio Verify our code is ignored (Twilio makes its own)."""
    s = get_settings()
    p = provider()
    try:
        if p == "twilio_verify":
            r = httpx.post(f"https://verify.twilio.com/v2/Services/{s.twilio_verify_sid}/Verifications",
                           auth=_auth(), data={"To": f"+91{phone}", "Channel": "sms"}, timeout=10)
        elif p == "twilio":
            r = httpx.post(f"https://api.twilio.com/2010-04-01/Accounts/{s.twilio_sid}/Messages.json", auth=_auth(),
                           data={"To": f"+91{phone}", "From": s.twilio_from,
                                 "Body": f"{code} is your Hunar Bol code. It expires in 5 minutes. Do not share it."}, timeout=10)
        else:
            return
    except httpx.HTTPError as e:
        raise SmsError(type(e).__name__)
    if r.status_code >= 400:
        raise SmsError(r.text[:200])


def check(phone: str, code: str) -> bool:
    """Twilio Verify only: ask Twilio whether the code is right."""
    s = get_settings()
    try:
        r = httpx.post(f"https://verify.twilio.com/v2/Services/{s.twilio_verify_sid}/VerificationCheck",
                       auth=_auth(), data={"To": f"+91{phone}", "Code": code}, timeout=10)
    except httpx.HTTPError as e:
        raise SmsError(type(e).__name__)
    if r.status_code == 404:
        return False  # expired or already used
    if r.status_code >= 400:
        raise SmsError(r.text[:200])
    return r.json().get("status") == "approved"
