"""Durable scoped pauses, with effective UTC expiry at dispatch time."""

import asyncio
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import probatio as vol

from .event_store import EventStore
from .repository import RequestError
from .schema import RECORD_ID, REVISION, number, text

SCOPES = ["global", "site", "group", "profile", "camera", "sensor"]
CHANNELS = ["both", "push", "email", "capture", "health"]
PAUSE_CHANGE = vol.Schema(
    {
        vol.Required("operation"): vol.In(["pause", "disable", "extend", "resume"]),
        vol.Optional("id"): RECORD_ID,
        vol.Optional("revision", default=0): REVISION,
        vol.Optional("scope", default="global"): vol.In(SCOPES),
        vol.Optional("scope_id", default=""): text(160),
        vol.Optional("channel", default="both"): vol.In(CHANNELS),
        vol.Optional("minutes", default=240): number(1, 10080),
        vol.Optional("reason", default=""): text(255),
        vol.Optional("confirmed", default=False): bool,
    }
)


def utc_now() -> str:
    return datetime.now(UTC).isoformat()


def eligible_cameras(event: dict, pauses: list[dict], channel: str) -> set[str]:
    """Keep cameras with at least one independently unpaused qualifying source."""
    applied = {
        (row["scope"], row["scope_id"])
        for row in pauses
        if row["channel"] == channel
        or (row["channel"] == "both" and channel in {"push", "email"})
    }
    if applied & {
        ("global", ""),
        ("site", event["site"]),
        ("group", event["group"]),
        ("profile", event["rule_id"]),
    }:
        return set()
    result = set()
    for camera in event["cameras"]:
        key = camera["id"]
        if ("camera", key) in applied:
            continue
        sources = [
            source["ref_id"] for source in event["sources"] if key in source["cameras"]
        ]
        if not sources or any(("sensor", source) not in applied for source in sources):
            result.add(key)
    return result


class Pauses:
    def __init__(self, store: EventStore, changed: Callable[[], None]) -> None:
        self.store = store
        self.changed = changed
        self.timer: asyncio.TimerHandle | None = None
        self.refresh_task: asyncio.Task | None = None
        self.closed = False

    @staticmethod
    def _active(conn, now: str) -> list:
        return [
            dict(row)
            for row in conn.execute(
                "SELECT id, revision, scope, scope_id, channel, created_at, "
                "expires_at, reason FROM pauses WHERE resumed_at IS NULL "
                "AND (expires_at IS NULL OR expires_at>?) "
                "ORDER BY created_at",
                (now,),
            )
        ]

    async def active(self) -> list[dict]:
        return await self.store.run(self._active, utc_now())

    async def reschedule(self) -> None:
        rows = await self.active()
        if self.closed:
            return
        if self.timer:
            self.timer.cancel()
            self.timer = None
        next_expiry = min(
            (row["expires_at"] for row in rows if row["expires_at"]), default=None
        )
        if next_expiry:
            remaining = datetime.fromisoformat(next_expiry) - datetime.now(UTC)
            self.timer = self.store.hass.loop.call_later(
                max(0, remaining.total_seconds()), self._wake
            )

    def _wake(self) -> None:
        self.timer = None
        if not self.closed:
            self.changed()
            self.refresh_task = self.store.hass.async_create_task(self.reschedule())

    @staticmethod
    def _change(conn, data: dict, actor: str, now: datetime) -> str:
        operation = data["operation"]
        key = data.get("id") or uuid4().hex
        now_text = now.isoformat()
        current = conn.execute("SELECT * FROM pauses WHERE id=?", (key,)).fetchone()
        if operation in {"pause", "disable"}:
            if current:
                # Retrying the same create request does not extend its deadline.
                if (
                    current["actor"] == actor
                    and current["scope"] == data["scope"]
                    and current["scope_id"] == data["scope_id"]
                    and current["channel"] == data["channel"]
                ):
                    return key
                raise RequestError("revision_conflict", 409)
            if conn.execute("SELECT COUNT(*) FROM pauses").fetchone()[0] >= 10000:
                raise RequestError("pause_limit", 409)
            expiry = (
                (now + timedelta(minutes=data["minutes"])).isoformat()
                if operation == "pause"
                else None
            )
            conn.execute(
                "INSERT INTO pauses VALUES(?,?,?,?,?,?,?,?,?,?)",
                (
                    key,
                    1,
                    data["scope"],
                    data["scope_id"],
                    data["channel"],
                    now_text,
                    expiry,
                    None,
                    actor,
                    data["reason"],
                ),
            )
            return key
        if not current:
            raise RequestError("not_found", 404)
        if operation == "resume" and current["resumed_at"]:
            return key
        if current["revision"] != data["revision"]:
            raise RequestError("revision_conflict", 409)
        if operation == "resume":
            conn.execute(
                "UPDATE pauses SET revision=revision+1,resumed_at=? WHERE id=?",
                (now_text, key),
            )
        else:
            if (
                current["resumed_at"]
                or not current["expires_at"]
                or current["expires_at"] <= now_text
            ):
                raise RequestError("pause_not_extendable", 409)
            expiry = (now + timedelta(minutes=data["minutes"])).isoformat()
            conn.execute(
                "UPDATE pauses SET revision=revision+1,expires_at=? WHERE id=?",
                (expiry, key),
            )
        return key

    async def change(self, value: dict, actor: str) -> str:
        key = await self.store.run(self._change, value, actor, datetime.now(UTC))
        self.changed()
        await self.reschedule()
        return key

    async def close(self) -> None:
        self.closed = True
        if self.timer:
            self.timer.cancel()
            self.timer = None
        if self.refresh_task:
            await asyncio.gather(self.refresh_task, return_exceptions=True)
