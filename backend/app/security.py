"""PIN hashing, session tokens and a small in-process rate limiter."""
import hashlib
import hmac
import secrets
import time
from collections import defaultdict, deque

SCRYPT = {"n": 2**14, "r": 8, "p": 1, "dklen": 32}


def hash_pin(pin: str, salt: str | None = None) -> tuple[str, str]:
    salt = salt or secrets.token_hex(16)
    digest = hashlib.scrypt(pin.encode(), salt=bytes.fromhex(salt), **SCRYPT)
    return digest.hex(), salt


def verify_pin(pin: str, pin_hash: str, salt: str) -> bool:
    digest, _ = hash_pin(pin, salt)
    return hmac.compare_digest(digest, pin_hash)


def new_token() -> tuple[str, str]:
    """Returns (token for the client, sha256 to store). The raw token is never stored."""
    token = secrets.token_urlsafe(32)
    return token, hashlib.sha256(token.encode()).hexdigest()


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


class RateLimiter:
    """Sliding-window limiter per key. In-process: good for one replica; use Redis when scaling out."""

    def __init__(self, limit: int, window_s: float):
        self.limit = limit
        self.window = window_s
        self.hits: dict[str, deque[float]] = defaultdict(deque)

    def allow(self, key: str) -> bool:
        now = time.monotonic()
        q = self.hits[key]
        while q and now - q[0] > self.window:
            q.popleft()
        if len(q) >= self.limit:
            return False
        q.append(now)
        return True

    def reset(self) -> None:
        self.hits.clear()


auth_limiter = RateLimiter(limit=20, window_s=60)  # per IP, all auth endpoints
