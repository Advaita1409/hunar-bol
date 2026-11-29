from fastapi import APIRouter, Depends

from app.db import connect, now_iso
from app.deps import device_id
from app.schemas import Profile

router = APIRouter(prefix="/api/profile", tags=["profile"])

FIELDS = ["name", "phone", "city", "skills", "experience", "daily_rate", "langs"]


@router.get("", response_model=Profile)
def get_profile(dev: str = Depends(device_id)):
    with connect() as c:
        r = c.execute(f"SELECT {', '.join(FIELDS)} FROM profiles WHERE device_id = ?", (dev,)).fetchone()
    return Profile(**dict(r)) if r else Profile()


@router.put("", response_model=Profile)
def put_profile(body: Profile, dev: str = Depends(device_id)):
    vals = [getattr(body, f) for f in FIELDS]
    with connect() as c:
        c.execute(
            f"INSERT INTO profiles (device_id, {', '.join(FIELDS)}, updated_at) VALUES (?, {', '.join('?' * len(FIELDS))}, ?) "
            f"ON CONFLICT(device_id) DO UPDATE SET {', '.join(f'{f}=excluded.{f}' for f in FIELDS)}, updated_at=excluded.updated_at",
            [dev, *vals, now_iso()],
        )
    return body
