"""Request ids, JSON logs, security headers, simple in-process metrics and optional Sentry."""
import json
import logging
import os
import time
import uuid
from collections import Counter

from fastapi import FastAPI, Request

METRICS: Counter = Counter()
LATENCY_MS: Counter = Counter()
STARTED = time.time()


class JsonFormatter(logging.Formatter):
    def format(self, r: logging.LogRecord) -> str:
        base = {"t": self.formatTime(r, "%Y-%m-%dT%H:%M:%S"), "level": r.levelname, "msg": r.getMessage(), "logger": r.name}
        for k in ("request_id", "method", "path", "status", "ms", "error"):
            if hasattr(r, k):
                base[k] = getattr(r, k)
        return json.dumps(base)


def setup_logging() -> None:
    h = logging.StreamHandler()
    h.setFormatter(JsonFormatter())
    log = logging.getLogger("hunarbol")
    log.handlers = [h]
    log.setLevel(os.getenv("LOG_LEVEL", "INFO"))
    log.propagate = False


SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), geolocation=(), microphone=(self)",
    "Cache-Control": "no-store",
}


def install(app: FastAPI) -> None:
    setup_logging()
    log = logging.getLogger("hunarbol")
    dsn = os.getenv("SENTRY_DSN", "")
    if dsn:
        try:  # optional dependency
            import sentry_sdk

            sentry_sdk.init(dsn=dsn, traces_sample_rate=0.1, send_default_pii=False)
        except ImportError:
            log.warning("SENTRY_DSN set but sentry-sdk not installed")

    @app.middleware("http")
    async def observe(request: Request, call_next):
        rid = request.headers.get("x-request-id") or uuid.uuid4().hex[:16]
        t0 = time.perf_counter()
        try:
            response = await call_next(request)
        except Exception as e:
            METRICS["http_5xx"] += 1
            log.exception("unhandled", extra={"request_id": rid, "path": request.url.path, "error": type(e).__name__})
            raise
        ms = round((time.perf_counter() - t0) * 1000, 1)
        route = request.scope.get("route")
        key = f"{request.method} {getattr(route, 'path', 'unmatched')}"
        METRICS[f"{key} {response.status_code // 100}xx"] += 1
        LATENCY_MS[key] += ms
        response.headers["X-Request-Id"] = rid
        for k, v in SECURITY_HEADERS.items():
            response.headers.setdefault(k, v)
        if request.url.path not in ("/api/health", "/api/ready"):
            log.info("request", extra={"request_id": rid, "method": request.method, "path": request.url.path, "status": response.status_code, "ms": ms})
        return response
