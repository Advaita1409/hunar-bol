"""Shared writers for audit, analytics events and notifications."""
import json
import uuid

from app.db import Conn, now_iso


def audit(c: Conn, actor_id: str | None, action: str, entity: str, entity_id: str = "", meta: dict | None = None, ip: str = "") -> None:
    c.execute(
        "INSERT INTO audit_log (id, actor_id, action, entity, entity_id, meta_json, ip, created_at) VALUES (?,?,?,?,?,?,?,?)",
        (str(uuid.uuid4()), actor_id, action, entity, entity_id, json.dumps(meta or {}), ip, now_iso()),
    )


def event(c: Conn, name: str, user_id: str | None = None, owner_key: str = "", props: dict | None = None) -> None:
    c.execute(
        "INSERT INTO events (id, user_id, owner_key, name, props_json, created_at) VALUES (?,?,?,?,?,?)",
        (str(uuid.uuid4()), user_id, owner_key, name, json.dumps(props or {}), now_iso()),
    )


def notify(c: Conn, user_id: str, kind: str, title: str, body: str = "", link: str = "") -> None:
    c.execute(
        "INSERT INTO notifications (id, user_id, kind, title, body, link, created_at) VALUES (?,?,?,?,?,?,?)",
        (str(uuid.uuid4()), user_id, kind, title, body, link, now_iso()),
    )
