"""Passive camera, host and provider observations with bounded alert delivery."""

import asyncio
import math
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

from homeassistant.core import State, callback

from .capture import request_limit
from .const import APP_GATEWAY
from .health_db import incident_history, reconcile
from .repository import RequestError
from .schedule import inside

MAX_TRACKS = 256
REFRESH_SECONDS = 30


@dataclass(frozen=True)
class Track:
    key: str
    rule_id: str
    kind: str
    ref: dict
    camera: dict | None = None


def reading(state: State | None, now: datetime, stale: int, role: str) -> dict | None:
    """Include only typed, explicitly mapped telemetry and HA report timestamps."""
    if not state or state.state in {"unknown", "unavailable"}:
        return None
    unit = state.attributes.get("unit_of_measurement")
    if unit is not None and not isinstance(unit, str):
        return None
    if role in {"sleep", "charging"}:
        if state.state not in {"on", "off"}:
            return None
        value: float | bool = state.state == "on"
        unit = None
    else:
        try:
            value = float(state.state)
        except ValueError:
            return None
        if not math.isfinite(value):
            return None
        if role == "battery":
            if not 0 <= value <= 100 or unit not in {None, "%"}:
                return None
            unit = "%"
        elif unit not in {"W", "kW", "Wh", "kWh"}:
            return None
    return {
        "value": value,
        "unit": unit,
        "reported_at": state.last_reported.isoformat(),
        "stale": now - state.last_reported >= timedelta(seconds=stale),
    }


class Health:
    def __init__(self, runtime) -> None:
        self.runtime = runtime
        self.hass = runtime.hass
        self.store = runtime.events.store
        self.tracks: tuple[Track, ...] = ()
        self.entities: dict[str, dict] = {}
        self.watching: set[str] = set()
        self.rules: dict[str, dict] = {}
        self.rows: list[dict] = []
        self.timer: asyncio.TimerHandle | None = None
        self.task: asyncio.Task | None = None
        self.pending = False
        self.closed = False
        self.limited = False
        self.started_at: datetime | None = None
        self.outbound = asyncio.Semaphore(4)

    @callback
    def configure(self, records: list[dict], entities: dict[str, dict]) -> None:
        rules = {
            row["id"]: row
            for row in records
            if row["mode"] != "disabled" and row["profile"]["health"]["enabled"]
        }
        tracks = {}
        watching = set()
        for key, rule in rules.items():
            profile = rule["profile"]
            config = profile["health"]
            sources = [
                (kind, ref, None)
                for kind, field in (
                    ("host", "hosts"),
                    ("provider", "providers"),
                    ("sensor", "entities"),
                )
                for ref in config[field]
            ] + [("channel", camera["ref"], camera) for camera in profile["cameras"]]
            for kind, ref, camera in sources:
                track_key = f"{key}/{kind}/{ref['id']}"
                tracks[track_key] = Track(track_key, key, kind, ref, camera)
        self.limited = len(tracks) > MAX_TRACKS
        self.tracks = tuple(list(tracks.values())[:MAX_TRACKS])
        self.entities, self.rules = entities, rules
        for track in self.tracks:
            refs = [track.ref]
            if track.camera:
                settings = track.camera["power_status"]
                refs.extend(
                    ref
                    for role in ("sleep", "battery", "charging", "solar")
                    for ref in settings[role]
                )
            watching.update(
                row["entity_id"] for ref in refs if (row := entities.get(ref["id"]))
            )
        self.watching = watching
        self.rows = [row for row in self.rows if row["key"] in tracks]
        self.queue()

    def state(self, ref: dict) -> State | None:
        current = self.entities.get(ref["id"])
        if not current or "disabled" in current["flags"]:
            return None
        return self.hass.states.get(current["entity_id"])

    @callback
    def state_changed(self, entity_id: str) -> None:
        if entity_id in self.watching:
            self.queue()

    @callback
    def queue(self, delay: float = 0.25) -> None:
        if self.closed or not self.tracks or not self.hass.is_running:
            if self.timer:
                self.timer.cancel()
                self.timer = None
            return
        if self.task and not self.task.done():
            self.pending = True
            return
        if self.timer and self.timer.when() <= self.hass.loop.time() + delay:
            return
        if self.timer:
            self.timer.cancel()
        self.timer = self.hass.loop.call_later(delay, self._wake)

    @callback
    def _wake(self) -> None:
        self.timer = None
        if not self.closed:
            self.task = self.hass.async_create_task(
                self.refresh(), name="HA-CEM passive health"
            )

    def observe(
        self, track: Track, now: datetime, paused: list[dict]
    ) -> dict[str, Any]:
        rule = self.rules[track.rule_id]
        profile = rule["profile"]
        config = profile["health"]
        state = self.state(track.ref)
        current = self.entities.get(track.ref["id"])
        name = current["name"] if current else track.ref["entity_id"]
        signal = "unknown"
        reason = "No current HA availability report."
        if state and state.state != "unknown":
            unreachable = state.state == "unavailable" or (
                track.kind in {"host", "provider"} and state.state == "off"
            )
            signal = "offline" if unreachable else "online"
            reason = (
                "The configured host or provider sensor reports a loss of connectivity."
                if unreachable and track.kind in {"host", "provider"}
                else "Home Assistant reports the entity as unavailable."
                if unreachable
                else "Home Assistant reports the entity as available."
            )
            if track.kind in {"host", "provider"} and state.state not in {
                "on",
                "off",
                "unavailable",
            }:
                signal = "unknown"
                reason = "The connectivity sensor must report On or Off."
        maintenance = rule["mode"] == "maintenance" or inside(
            config["maintenance"], now, self.hass.config.time_zone
        )
        scopes = {
            ("global", ""),
            ("site", profile["site"]),
            ("group", profile["group"]),
            ("profile", track.rule_id),
            ("camera" if track.camera else "sensor", track.ref["id"]),
        }
        muted = any(
            row["channel"] == "health" and (row["scope"], row["scope_id"]) in scopes
            for row in paused
        )
        quiet = inside(config["quiet"], now, self.hass.config.time_zone)
        row = {
            "key": track.key,
            "rule_id": track.rule_id,
            "kind": track.kind,
            "name": name,
            "site": profile["site"],
            "profile": profile["name"],
            "entity_id": state.entity_id if state else track.ref["entity_id"],
            "reported_at": state.last_reported.isoformat() if state else None,
            "threshold": config["offline_seconds"],
            "recovery": config["recovery"],
            "maintenance": maintenance,
            "muted": muted,
            "quiet": quiet,
            "battery_alerts": config["battery_alerts"],
            "allow_alerts": rule["mode"] == "operate"
            and config["alerts"]
            and bool(config["recipients"])
            and not (maintenance or muted or quiet),
        }
        if track.camera:
            camera = track.camera
            options = camera["power_status"]
            for role in ("sleep", "battery", "charging", "solar"):
                refs = options[role]
                row[role] = (
                    reading(self.state(refs[0]), now, options["stale_seconds"], role)
                    if refs
                    else None
                )
            if row["battery"]:
                row["battery"].update(
                    warning=options["warning"], critical=options["critical"]
                )
            row["battery_ref"] = (
                options["battery"][0]["id"] if options["battery"] else ""
            )
            sleep = row["sleep"]
            if sleep and not sleep["stale"] and sleep["value"]:
                signal = "sleeping"
                reason = "The configured sleep sensor reports sleeping."
            elif camera["power"] in {"battery", "solar"}:
                # Entity unavailability alone cannot distinguish sleep from outage.
                if signal == "offline" and (not sleep or sleep["stale"]):
                    signal = "unknown"
                    reason = (
                        "Availability is unconfirmed while sleep status is missing "
                        "or stale."
                    )
                if (
                    signal == "online"
                    and state
                    and now - state.last_reported
                    >= timedelta(seconds=options["stale_seconds"])
                ):
                    signal = "stale"
                    reason = (
                        "The camera's last HA report is older than its freshness limit."
                    )
            limit = request_limit(camera)
            capture_key = camera["capture"]["id"]
            row.update(
                power=camera["power"],
                connection=camera["connection"],
                capture_key=capture_key,
                limit=self.runtime.events.adapters.limits.get(capture_key, limit),
                request_warning_percent=camera["request_warning_percent"],
                requests=0,
            )
        row["signal"] = signal
        row["reason"] = "Health maintenance is active." if maintenance else reason
        return row

    async def refresh(self) -> None:
        try:
            now = datetime.now(UTC)
            if self.started_at is None:
                self.started_at = now
            paused = await self.runtime.events.pauses.active()
            rules = self.rules
            observations = [self.observe(track, now, paused) for track in self.tracks]
            if now - self.started_at < timedelta(seconds=REFRESH_SECONDS):
                for row in observations:
                    row["allow_alerts"] = False
            rows, alerts = await self.store.run(reconcile, observations, now)
            if self.rules is not rules or self.closed:
                return
            if rows != self.rows:
                self.rows = rows
                self.runtime.changed(None)
            if alerts:
                async with asyncio.timeout(15), asyncio.TaskGroup() as jobs:
                    for key, items in alerts.items():
                        jobs.create_task(
                            self.deliver(
                                rules[key], "Camera health", "\n".join(items), rules
                            )
                        )
        except (RequestError, TimeoutError):
            return
        finally:
            self.task = None
            delay = 0.25 if self.pending else REFRESH_SECONDS
            self.pending = False
            self.queue(delay)

    async def deliver(
        self, rule: dict, title: str, message: str, rules: dict, recipient: str = ""
    ) -> int:
        config = rule["profile"]["health"]
        targets = [recipient] if recipient else config["recipients"]

        async def submit(key: str) -> bool:
            async with self.outbound:
                if self.closed or self.rules is not rules:
                    return False
                channel = "email"
                selected = self.runtime.events.notifier.target(channel, key)
                if selected is None:
                    channel = "push"
                    selected = self.runtime.events.notifier.target(channel, key)
                if selected is None:
                    return False
                domain, service, data = selected
                try:
                    async with asyncio.timeout(5):
                        payload = data | {"title": title, "message": message}
                        if gateway := self.hass.data.get(APP_GATEWAY):
                            await gateway.notify(channel, key, payload)
                        else:
                            await self.hass.services.async_call(
                                domain, service, payload, blocking=True
                            )
                except Exception:
                    return False
                return True

        return sum(
            await asyncio.gather(*(submit(key) for key in dict.fromkeys(targets)))
        )

    async def status(self, site: str) -> dict:
        rows = [row for row in self.rows if not site or row["site"] == site]
        history = await self.store.run(incident_history, [row["key"] for row in rows])
        return {
            "schema_version": 1,
            "rows": rows,
            "incidents": history,
            "sites": sorted({row["site"] for row in self.rows if row["site"]}),
            "limited": self.limited,
            "targets": [
                {
                    "id": rule["id"],
                    "name": rule["profile"]["name"],
                    "recipients": rule["profile"]["health"]["recipients"],
                }
                for rule in self.rules.values()
                if rule["profile"]["health"]["recipients"]
                and (not site or rule["profile"]["site"] == site)
            ],
        }

    async def test(self, rule_id: str, recipient: str) -> int:
        rules = self.rules
        rule = rules.get(rule_id)
        if not rule or recipient not in rule["profile"]["health"]["recipients"]:
            raise RequestError("health_target_unavailable", 422)
        return await self.deliver(
            rule,
            "Camera health test",
            "Requested Home Assistant health notification test.",
            rules,
            recipient,
        )

    async def close(self) -> None:
        self.closed = True
        if self.timer:
            self.timer.cancel()
            self.timer = None
        if self.task:
            self.task.cancel()
            await asyncio.gather(self.task, return_exceptions=True)
