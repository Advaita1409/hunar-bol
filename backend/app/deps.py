import re

from fastapi import Header, HTTPException

DEVICE_RE = re.compile(r"^[A-Za-z0-9-]{1,64}$")


def device_id(x_device_id: str = Header(default="local")) -> str:
    """Accounts come later. Until then each phone sends a random id and only sees its own rows."""
    if not DEVICE_RE.match(x_device_id):
        raise HTTPException(status_code=400, detail="invalid X-Device-Id")
    return x_device_id
