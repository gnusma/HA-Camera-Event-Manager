"""Dry-run retention and a crash-resumable, owned-file cleanup journal."""

import asyncio
import json
import os
import shutil
import stat
import tempfile
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from time import monotonic
from uuid import uuid4

import probatio as vol
from homeassistant.core import callback
from homeassistant.helpers.event import async_track_time_change

from .event_store import UUID, EventStore
from .repository import RequestError
from .schema import number, text

MAX_BATCH = 100
TERMINAL = {"completed", "partial", "failed", "interrupted", "test_notification"}
POLICY = vol.Schema(
    {
        vol.Optional("retention_days", default=30): number(1, 3650),
        vol.Optional("quota_mb", default=5120): number(1, 1_000_000),
        vol.Optional("min_free_mb", default=128): number(0, 100000),
        vol.Optional("automatic", default=False): bool,
        vol.Optional("camera_days", default=dict): vol.All(
            {vol.All(text(160), vol.Match(r"^(registry|state):.+")): number(1, 3650)},
            vol.Length(max=256),
        ),
    }
)


def load_policy(conn) -> dict:
    row = conn.execute("SELECT revision,value FROM archive_policy").fetchone()
    return (
        {"revision": row["revision"], "values": POLICY(json.loads(row["value"]))}
        if row
        else {
            "revision": 0,
            "values": POLICY({}),
        }
    )


def save_policy(conn, revision: int, values: dict) -> dict:
    current = load_policy(conn)
    if current["revision"] != revision:
        raise RequestError("revision_conflict", 409)
    revision += 1
    conn.execute(
        "INSERT INTO archive_policy VALUES(1,?,?) ON CONFLICT(singleton) "
        "DO UPDATE SET revision=excluded.revision,value=excluded.value",
        (revision, json.dumps(values)),
    )
    return {"revision": revision, "values": values}


def _expired(row, values: dict, now: datetime) -> bool:
    if row["protected"] or row["status"] not in TERMINAL:
        return False
    event = json.loads(row["payload"])
    baseline = (
        event.get("storage", {}).get("retention_days") or values["retention_days"]
    )
    days = row["retention_days"] or max(
        (
            values["camera_days"].get(camera["id"], baseline)
            for camera in event["cameras"]
        ),
        default=baseline,
    )
    return datetime.fromisoformat(row["created_at"]) <= now - timedelta(days=days)


def _plan(conn, now: datetime) -> dict:
    config = load_policy(conn)
    rows = conn.execute(
        "SELECT e.* FROM events e WHERE protected=0 AND created_at<=? "
        "AND NOT EXISTS(SELECT 1 FROM attempts a "
        "WHERE a.event_id=e.id AND a.outcome='submitting') "
        "ORDER BY created_at,id",
        ((now - timedelta(days=1)).isoformat(),),
    )
    candidates = []
    for row in rows:
        if not _expired(row, config["values"], now):
            continue
        files, size = conn.execute(
            "SELECT COUNT(*),COALESCE(SUM(bytes),0) FROM frames WHERE event_id=?",
            (row["id"],),
        ).fetchone()
        candidates.append(
            {
                "id": row["id"],
                "revision": row["revision"],
                "files": files,
                "bytes": size,
                "label": row["detection"],
                "created_at": row["created_at"],
            }
        )
        if len(candidates) > MAX_BATCH:
            break
    return {
        "candidates": candidates[:MAX_BATCH],
        "policy_revision": config["revision"],
        "more": len(candidates) > MAX_BATCH,
    }


class Archive:
    """Owns archive configuration, confirmed plans and maintenance lifecycle."""

    def __init__(self, store: EventStore, changed: Callable[[], None]) -> None:
        self.store = store
        self.changed = changed
        self.plans: dict[str, tuple[float, str, dict]] = {}
        self.lock = asyncio.Lock()
        self.unsubscribe: Callable | None = None
        self.scheduled_task: asyncio.Task | None = None
        self.closed = False

    @callback
    def start(self) -> None:
        self.unsubscribe = async_track_time_change(
            self.store.hass, self._schedule, hour=3, minute=30, second=0
        )

    @callback
    def _schedule(self, now: datetime) -> None:
        if not self.closed and not self.lock.locked():
            self.scheduled_task = self.store.hass.async_create_task(
                self.automatic(now), name="ha_cem scheduled archive retention"
            )

    async def close(self) -> None:
        self.closed = True
        if self.unsubscribe:
            self.unsubscribe()
            self.unsubscribe = None
        if self.scheduled_task:
            self.scheduled_task.cancel()
            await asyncio.gather(self.scheduled_task, return_exceptions=True)
        async with self.lock:
            self.plans.clear()

    def _status(self, conn) -> dict:
        config = load_policy(conn)
        counts = conn.execute(
            "SELECT (SELECT COUNT(*) FROM events),COUNT(*),"
            "COALESCE(SUM(bytes),0) FROM frames"
        ).fetchone()
        disk = shutil.disk_usage(self.store.base)
        return {
            "schema_version": 1,
            **config,
            "root": "managed_default",
            "events": counts[0],
            "frames": counts[1],
            "used_bytes": counts[2],
            "free_bytes": disk.free,
            "total_bytes": disk.total,
            "low_space": disk.free < config["values"]["min_free_mb"] * 1024**2,
            "quota_reached": counts[2] >= config["values"]["quota_mb"] * 1024**2,
            "runs": [
                self._run_summary(conn, row["id"])
                for row in conn.execute(
                    "SELECT id FROM cleanup_runs ORDER BY created_at DESC LIMIT 10"
                )
            ],
        }

    async def status(self) -> dict:
        return await self.store.run(self._status)

    def _verify_storage(self, conn) -> dict:
        self.store._directory(self.store.media)
        with tempfile.TemporaryFile(dir=self.store.media) as probe:
            probe.write(b"ha_cem")
            probe.flush()
            os.fsync(probe.fileno())
            probe.seek(0)
            if probe.read() != b"ha_cem":
                raise RequestError("archive_probe_failed", 503)
        return self._status(conn)

    async def verify_storage(self) -> dict:
        return await self.store.run(self._verify_storage)

    async def preview(self, actor: str) -> dict:
        if self.closed:
            raise RequestError("events_not_loaded", 503)
        plan = await self.store.run(_plan, datetime.now(UTC))
        token = uuid4().hex
        self.plans = {
            key: value for key, value in self.plans.items() if value[0] > monotonic()
        }
        if len(self.plans) >= 16:
            del self.plans[next(iter(self.plans))]
        self.plans[token] = (monotonic() + 300, actor, plan)
        return {"schema_version": 1, "token": token, **plan}

    @staticmethod
    def _journal(conn, plan: dict, actor: str, now: datetime) -> str:
        if load_policy(conn)["revision"] != plan["policy_revision"]:
            raise RequestError("stale_cleanup_plan", 409)
        if conn.execute(
            "SELECT 1 FROM cleanup_items WHERE outcome='pending' LIMIT 1"
        ).fetchone():
            raise RequestError("cleanup_recovery_pending", 409)
        key = uuid4().hex
        conn.execute(
            "INSERT INTO cleanup_runs VALUES(?,?,NULL,?)", (key, now.isoformat(), actor)
        )
        conn.executemany(
            "INSERT INTO cleanup_items VALUES(?,?,?,'pending',?,?)",
            [
                (key, row["id"], row["revision"], row["files"], row["bytes"])
                for row in plan["candidates"]
            ],
        )
        return key

    async def execute(self, token: str, actor: str) -> dict:
        if self.closed or self.lock.locked():
            raise RequestError("cleanup_busy", 409)
        async with self.lock:
            plan = self.plans.get(token)
            if not plan or plan[0] <= monotonic() or plan[1] != actor:
                raise RequestError("stale_cleanup_plan", 409)
            del self.plans[token]
            key = await self.store.run(self._journal, plan[2], actor, datetime.now(UTC))
            return await self._process(key)

    async def automatic(self, now: datetime) -> None:
        if self.closed or self.lock.locked():
            return
        async with self.lock:
            try:
                await self._recover()
                if not (await self.store.run(load_policy))["values"]["automatic"]:
                    return
                actor = f"daily:{now.date().isoformat()}"
                ran_today = await self.store.run(
                    lambda conn: (
                        conn.execute(
                            "SELECT 1 FROM cleanup_runs WHERE actor=? LIMIT 1", (actor,)
                        ).fetchone()
                        is not None
                    )
                )
                if ran_today:
                    return
                plan = await self.store.run(_plan, now.astimezone(UTC))
                if plan["candidates"]:
                    key = await self.store.run(
                        self._journal, plan, actor, now.astimezone(UTC)
                    )
                    await self._process(key)
            except RequestError:
                return

    async def _recover(self) -> None:
        keys = await self.store.run(
            lambda conn: [
                row[0]
                for row in conn.execute(
                    "SELECT id FROM cleanup_runs WHERE finished_at IS NULL "
                    "ORDER BY created_at LIMIT 10"
                )
            ],
        )
        for key in keys:
            await self._process(key)

    async def recover(self) -> None:
        async with self.lock:
            if not self.closed:
                await self._recover()

    async def _process(self, key: str) -> dict:
        rows = await self.store.run(
            lambda conn: [
                dict(row)
                for row in conn.execute(
                    "SELECT * FROM cleanup_items WHERE run_id=? AND outcome='pending'",
                    (key,),
                )
            ]
        )
        for row in rows:
            await self.store.run(self._remove, row, datetime.now(UTC))
        result = await self.store.run(self._complete, key, datetime.now(UTC))
        self.changed()
        return result

    def _remove(self, conn, item: dict, now: datetime) -> None:
        key = item["event_id"]
        row = conn.execute("SELECT * FROM events WHERE id=?", (key,)).fetchone()
        busy = conn.execute(
            "SELECT 1 FROM attempts WHERE event_id=? AND outcome='submitting'", (key,)
        ).fetchone()
        if not row:
            outcome = "already_removed"
        elif (
            busy
            or item["revision"] != row["revision"]
            or not _expired(row, load_policy(conn)["values"], now)
        ):
            outcome = "skipped"
        else:
            frames = [
                (frame["id"], frame["bytes"])
                for frame in conn.execute(
                    "SELECT id,bytes FROM frames WHERE event_id=?", (key,)
                )
            ]
            outcome = self._unlink_owned(key, frames)
            if outcome == "removed":
                conn.execute("DELETE FROM frames WHERE event_id=?", (key,))
                conn.execute("DELETE FROM attempts WHERE event_id=?", (key,))
                conn.execute("DELETE FROM events WHERE id=?", (key,))
        # A partial filesystem failure can resume from this committed journal.
        if outcome != "retry":
            conn.execute(
                "UPDATE cleanup_items SET outcome=? WHERE run_id=? AND event_id=?",
                (outcome, item["run_id"], key),
            )

    def _unlink_owned(self, event_id: str, frames: list[tuple]) -> str:
        if (
            not UUID.fullmatch(event_id)
            or any(not UUID.fullmatch(key) for key, _ in frames)
            or self.store.media.resolve() != self.store.media
        ):
            return "unsafe"
        flags = os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW
        try:
            root = os.open(self.store.media, flags)
        except OSError:
            return "retry"
        try:
            try:
                folder = os.open(event_id, flags, dir_fd=root)
            except FileNotFoundError:
                return "removed"
            except OSError:
                return "unsafe"
            try:
                files = []
                for frame, size in frames:
                    name = f"{frame}.jpg"
                    try:
                        info = os.stat(name, dir_fd=folder, follow_symlinks=False)
                    except FileNotFoundError:
                        continue
                    if (
                        not stat.S_ISREG(info.st_mode)
                        or info.st_nlink != 1
                        or info.st_size != size
                    ):
                        return "unsafe"
                    files.append((name, info.st_ino, info.st_dev))
                for name, inode, device in files:
                    current = os.stat(name, dir_fd=folder, follow_symlinks=False)
                    if current.st_ino != inode or current.st_dev != device:
                        return "unsafe"
                    os.unlink(name, dir_fd=folder)
                os.fsync(folder)
                return "removed"
            except OSError:
                return "retry"
            finally:
                os.close(folder)
        finally:
            os.close(root)

    @staticmethod
    def _run_summary(conn, key: str) -> dict:
        run = conn.execute(
            "SELECT id,created_at,finished_at FROM cleanup_runs WHERE id=?", (key,)
        ).fetchone()
        groups = {
            row[0]: {"events": row[1], "files": row[2], "bytes": row[3]}
            for row in conn.execute(
                "SELECT outcome,COUNT(*),SUM(files),SUM(bytes) FROM cleanup_items "
                "WHERE run_id=? GROUP BY outcome",
                (key,),
            )
        }
        return {**dict(run), "outcomes": groups}

    def _complete(self, conn, key: str, now: datetime) -> dict:
        if not conn.execute(
            "SELECT 1 FROM cleanup_items WHERE run_id=? AND outcome='pending'", (key,)
        ).fetchone():
            conn.execute(
                "UPDATE cleanup_runs SET finished_at=? WHERE id=?",
                (now.isoformat(), key),
            )
        return self._run_summary(conn, key)
