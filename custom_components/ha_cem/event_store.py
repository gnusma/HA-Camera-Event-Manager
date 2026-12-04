"""Private event index, owned JPEGs and bounded SQLite operations."""

import asyncio
import json
import os
import re
import shutil
import sqlite3
import stat
from collections.abc import Callable
from contextlib import closing, suppress
from io import BytesIO
from pathlib import Path
from tempfile import NamedTemporaryFile
from typing import Any

from homeassistant.core import HomeAssistant
from PIL import Image, UnidentifiedImageError

from .archive_db import (
    MIGRATION,
    annotate,
    event_cameras,
    event_metadata,
    gallery,
    gallery_choices,
)
from .health_db import HEALTH_MIGRATION
from .repository import RequestError

MAX_FRAME = 8 * 1024 * 1024
MAX_PIXELS = 16_000_000
SCHEMA_VERSION = 3
UUID = re.compile(r"[0-9a-f]{32}\Z")

SCHEMA = """
CREATE TABLE events (
    id TEXT PRIMARY KEY, created_at TEXT NOT NULL, rule_id TEXT NOT NULL,
    status TEXT NOT NULL, payload TEXT NOT NULL
);
CREATE INDEX events_recent ON events(created_at DESC, id);
CREATE INDEX events_rule ON events(rule_id, created_at DESC);
CREATE TABLE frames (
    id TEXT PRIMARY KEY, event_id TEXT NOT NULL REFERENCES events(id),
    camera_id TEXT NOT NULL, sequence INTEGER NOT NULL, captured_at TEXT NOT NULL,
    bytes INTEGER NOT NULL, adapter TEXT NOT NULL,
    UNIQUE(event_id, camera_id, sequence)
);
CREATE INDEX frames_event ON frames(event_id, captured_at, sequence);
CREATE TABLE attempts (
    id INTEGER PRIMARY KEY, event_id TEXT NOT NULL REFERENCES events(id),
    at TEXT NOT NULL, channel TEXT NOT NULL, recipient_ref TEXT NOT NULL,
    outcome TEXT NOT NULL
);
CREATE INDEX attempts_event ON attempts(event_id, id);
CREATE TABLE pauses (
    id TEXT PRIMARY KEY, revision INTEGER NOT NULL, scope TEXT NOT NULL,
    scope_id TEXT NOT NULL, channel TEXT NOT NULL, created_at TEXT NOT NULL,
    expires_at TEXT, resumed_at TEXT, actor TEXT NOT NULL, reason TEXT NOT NULL
);
"""


def jpeg_bytes(data: bytes) -> bytes:
    """Decode bounded JPEG input before committing it to private storage."""
    if not data or len(data) > MAX_FRAME or not data.startswith(b"\xff\xd8"):
        raise RequestError("invalid_jpeg", 422)
    try:
        with Image.open(BytesIO(data), formats=["JPEG"]) as image:
            if image.width * image.height > MAX_PIXELS:
                raise RequestError("image_dimensions", 422)
            image.load()
    except (OSError, ValueError, UnidentifiedImageError, Image.DecompressionBombError):
        raise RequestError("invalid_jpeg", 422) from None
    return data


def jpeg_thumbnail(data: bytes) -> bytes:
    data = jpeg_bytes(data)
    with Image.open(BytesIO(data), formats=["JPEG"]) as image:
        image.thumbnail((240, 160))
        output = BytesIO()
        image.convert("RGB").save(output, "JPEG", quality=78)
        return output.getvalue()


class EventStore:
    """Each operation runs on HA's executor with a short-lived connection."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.base = Path(hass.config.path(".storage", "ha_cem_events"))
        self.media = self.base / "camera_events" / "ha_cem"
        self.database = self.base / "events.sqlite3"
        self.lock = asyncio.Lock()
        self.ready = False

    @staticmethod
    def _directory(path: Path) -> None:
        if path.is_symlink() or path.resolve() != path:
            raise RequestError("unsafe_storage", 503)
        path.mkdir(mode=0o700, parents=True, exist_ok=True)

    def _connection(self) -> sqlite3.Connection:
        if self.database.is_symlink() or self.database.resolve() != self.database:
            raise RequestError("unsafe_storage", 503)
        conn = sqlite3.connect(self.database, timeout=3)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        return conn

    def _initialize(self) -> None:
        self._directory(self.media)
        with closing(self._connection()) as conn, conn:
            version = conn.execute("PRAGMA user_version").fetchone()[0]
            if version in {0, 1, 2}:
                conn.execute("PRAGMA journal_mode = WAL")
                scripts = (SCHEMA if version == 0 else "") + (
                    MIGRATION if version < 2 else ""
                )
                conn.executescript(
                    f"BEGIN IMMEDIATE;{scripts}{HEALTH_MIGRATION}"
                    f"PRAGMA user_version={SCHEMA_VERSION};COMMIT;"
                )
            elif version != SCHEMA_VERSION:
                raise RequestError("unsupported_event_store", 503)
            conn.execute(
                "UPDATE events SET status='interrupted' "
                "WHERE status IN ('pending','capturing')"
            )
            conn.execute(
                "UPDATE attempts SET outcome='unknown_after_restart' "
                "WHERE outcome='submitting'"
            )

    async def open(self) -> None:
        async with self.lock:
            await self.hass.async_add_executor_job(self._initialize)
            self.ready = True

    def _execute(self, task: Callable, args: tuple) -> Any:
        with closing(self._connection()) as conn, conn:
            return task(conn, *args)

    async def run(self, task: Callable, *args: Any) -> Any:
        async with self.lock:
            if not self.ready:
                raise RequestError("events_not_loaded", 503)
            future = self.hass.async_add_executor_job(self._execute, task, args)
            try:
                return await asyncio.shield(future)
            except asyncio.CancelledError:
                await asyncio.gather(future, return_exceptions=True)
                raise
            except (OSError, sqlite3.Error):
                raise RequestError("event_storage_failed", 503) from None

    async def close(self) -> None:
        async with self.lock:
            self.ready = False

    @staticmethod
    def _begin(conn, event: dict) -> None:
        if conn.execute("SELECT COUNT(*) FROM events").fetchone()[0] >= 10000:
            raise RequestError("event_limit", 409)
        conn.execute(
            "INSERT INTO events"
            "(id,created_at,rule_id,status,payload,site,detection,test) "
            "VALUES (?,?,?,?,?,?,?,?)",
            (
                event["id"],
                event["created_at"],
                event["rule_id"],
                "capturing",
                json.dumps(event, allow_nan=False),
                event.get("site", ""),
                event.get("label", ""),
                event.get("test", False),
            ),
        )
        event_cameras(conn, event)

    async def begin(self, event: dict) -> None:
        await self.run(self._begin, event)

    @staticmethod
    def _finish(conn, event: dict, status: str) -> None:
        conn.execute(
            "UPDATE events SET status=?, payload=? WHERE id=?",
            (status, json.dumps(event, allow_nan=False), event["id"]),
        )

    async def finish(self, event: dict, status: str) -> None:
        await self.run(self._finish, event, status)

    def path(self, event_id: str, frame_id: str) -> Path:
        if not UUID.fullmatch(event_id) or not UUID.fullmatch(frame_id):
            raise RequestError("not_found", 404)
        path = self.media / event_id / f"{frame_id}.jpg"
        if path.resolve() != path:
            raise RequestError("unsafe_media", 404)
        return path

    def _save_frame(self, conn, frame: dict, data: bytes) -> None:
        data = jpeg_bytes(data)
        policy_row = conn.execute("SELECT value FROM archive_policy").fetchone()
        policy = json.loads(policy_row[0]) if policy_row else {}
        limit = policy.get("quota_mb", 5120) * 1024**2
        if (
            conn.execute("SELECT COALESCE(SUM(bytes),0) FROM frames").fetchone()[0]
            + len(data)
            > limit
        ):
            raise RequestError("event_storage_limit", 409)
        if (
            shutil.disk_usage(self.base).free - len(data)
            < policy.get("min_free_mb", 128) * 1024**2
        ):
            raise RequestError("archive_low_space", 409)
        row = conn.execute(
            "SELECT rule_id,payload FROM events WHERE id=?", (frame["event_id"],)
        ).fetchone()
        profile_quota = (
            json.loads(row["payload"]).get("storage", {}).get("quota_mb", 0)
            if row
            else 0
        )
        if row and row["rule_id"] and profile_quota:
            used = conn.execute(
                "SELECT COALESCE(SUM(f.bytes),0) FROM frames f JOIN events e "
                "ON e.id=f.event_id WHERE e.rule_id=?",
                (row["rule_id"],),
            ).fetchone()[0]
            if used + len(data) > profile_quota * 1024**2:
                raise RequestError("profile_storage_limit", 409)
        path = self.path(frame["event_id"], frame["id"])
        # Reject index conflicts before publishing a JPEG. A failed file operation
        # rolls the pending insert back through the transaction in _execute.
        conn.execute(
            "INSERT INTO frames VALUES (?,?,?,?,?,?,?)",
            (
                frame["id"],
                frame["event_id"],
                frame["camera_id"],
                frame["sequence"],
                frame["captured_at"],
                len(data),
                frame["adapter"],
            ),
        )
        self._directory(path.parent)
        with NamedTemporaryFile(
            dir=path.parent, suffix=".part", delete=False
        ) as handle:
            pending = Path(handle.name)
            try:
                handle.write(data)
                handle.flush()
                os.fsync(handle.fileno())
                # link fails if a frame path already exists and never overwrites it.
                os.link(pending, path)
            finally:
                pending.unlink(missing_ok=True)

    async def save_frame(self, frame: dict, data: bytes) -> None:
        await self.run(self._save_frame, frame, data)

    @staticmethod
    def _by_id(conn, key: str) -> dict:
        row = conn.execute("SELECT * FROM events WHERE id=?", (key,)).fetchone()
        if not row:
            raise RequestError("not_found", 404)
        event = json.loads(row["payload"])
        event["status"] = row["status"]
        event["metadata"] = event_metadata(row)
        event["frames"] = [
            dict(frame)
            for frame in conn.execute(
                "SELECT * FROM frames WHERE event_id=? ORDER BY captured_at, sequence",
                (key,),
            )
        ]
        event["attempts"] = [
            dict(row)
            for row in conn.execute(
                "SELECT at, channel, outcome FROM attempts "
                "WHERE event_id=? ORDER BY id",
                (key,),
            )
        ]
        return event

    async def get(self, key: str) -> dict:
        return await self.run(self._by_id, key)

    async def listing(self, rule_id: str, offset: int) -> dict:
        return await self.gallery({"rule_id": rule_id, "offset": offset})

    async def gallery(self, query: dict) -> dict:
        return await self.run(gallery, query)

    async def choices(self) -> dict:
        return await self.run(gallery_choices)

    async def annotate(self, event_id: str, values: dict) -> dict:
        return await self.run(annotate, event_id, values)

    @staticmethod
    def read_file(path: Path, limit: int = MAX_FRAME) -> bytes:
        """Bound reads and refuse symlinks, pipes, devices and directories."""
        try:
            descriptor = os.open(path, os.O_RDONLY | os.O_NONBLOCK | os.O_NOFOLLOW)
            with os.fdopen(descriptor, "rb") as stream:
                info = os.fstat(stream.fileno())
                if not stat.S_ISREG(info.st_mode) or info.st_size > limit:
                    raise RequestError("unsafe_media", 404)
                data = stream.read(limit + 1)
                if len(data) > limit:
                    raise RequestError("unsafe_media", 404)
                return data
        except OSError:
            raise RequestError("frame_unavailable", 404) from None

    def _read_frame(self, conn, event_id: str, frame_id: str) -> bytes:
        row = conn.execute(
            "SELECT bytes FROM frames WHERE event_id=? AND id=?", (event_id, frame_id)
        ).fetchone()
        if not row:
            raise RequestError("not_found", 404)
        data = self.read_file(self.path(event_id, frame_id))
        if len(data) != row["bytes"]:
            raise RequestError("frame_unavailable", 404)
        return data

    async def read_frame(self, event_id: str, frame_id: str) -> bytes:
        return await self.run(self._read_frame, event_id, frame_id)

    def _thumbnail(self, conn, event_id: str, frame_id: str) -> bytes:
        return jpeg_thumbnail(self._read_frame(conn, event_id, frame_id))

    async def thumbnail(self, event_id: str, frame_id: str) -> bytes:
        return await self.run(self._thumbnail, event_id, frame_id)

    @staticmethod
    def _attempt(conn, event_id, at, channel, recipient, outcome) -> int:
        cur = conn.execute(
            "INSERT INTO attempts(event_id,at,channel,recipient_ref,outcome) "
            "VALUES(?,?,?,?,?)",
            (event_id, at, channel, recipient, outcome),
        )
        return cur.lastrowid

    async def attempt(self, event_id, at, channel, recipient, outcome) -> int:
        return await self.run(self._attempt, event_id, at, channel, recipient, outcome)

    @staticmethod
    def _attempt_done(conn, attempt: int, outcome: str) -> None:
        conn.execute("UPDATE attempts SET outcome=? WHERE id=?", (outcome, attempt))

    async def attempt_done(self, attempt: int, outcome: str) -> None:
        with suppress(RequestError):
            await self.run(self._attempt_done, attempt, outcome)
