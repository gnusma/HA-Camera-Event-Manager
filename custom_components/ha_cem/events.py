"""M3 event admission and bounded capture-to-delivery pipeline."""

import asyncio
import logging
from copy import deepcopy
from typing import Any
from uuid import uuid4

from homeassistant.core import HomeAssistant

from .capture import CaptureAdapters, frame_schedule, resolve_entity
from .event_store import EventStore
from .notify import Notifier
from .pauses import Pauses, eligible_cameras, utc_now
from .repository import RequestError

MAX_JOBS = 8
MAX_EVENT_CAMERAS = 16
MAX_EVENT_FRAMES = 64
_LOGGER = logging.getLogger(__name__)


class EventEngine:
    def __init__(self, hass: HomeAssistant, runtime) -> None:
        self.hass = hass
        self.runtime = runtime
        self.store = EventStore(hass)
        self.pauses = Pauses(self.store, lambda: runtime.changed(None))
        self.adapters = CaptureAdapters(hass, self.store)
        self.notifier = Notifier(hass, self.store, self.pauses)
        self.jobs: set[asyncio.Task] = set()
        self.closed = False

    async def open(self) -> None:
        await self.store.open()
        await self.pauses.reschedule()

    def _allowed(self, rule_id: str, revision: int) -> bool:
        if self.closed or not self.runtime.active:
            return False
        if not rule_id:
            return True
        rule = self.runtime.repository.data["rules"].get(rule_id)
        return bool(rule and rule["mode"] == "operate" and rule["revision"] == revision)

    def admit(self, match: dict) -> None:
        key, revision = match["rule_id"], match["revision"]
        if not self._allowed(key, revision) or len(self.jobs) >= MAX_JOBS:
            return
        profile = self.runtime.repository.data["rules"][key]["profile"]
        try:
            self.enqueue(
                profile,
                match["camera_ids"],
                match["sources"],
                key,
                revision,
                created_at=match["timestamp"],
            )
        except RequestError:
            # A profile with a stale camera reference never dispatches blindly.
            return

    def _payload(
        self,
        profile: dict,
        selected: list[str],
        sources: list[dict],
        rule_id: str,
        revision: int,
        created_at: str,
        test: bool,
    ) -> tuple[dict, list[tuple]]:
        planned = []
        cameras = []
        for camera in profile["cameras"]:
            key = camera["ref"]["id"]
            if key not in selected:
                continue
            capture = profile["capture"]
            schedule = frame_schedule(camera, capture, test=test)
            # The stored entity and label describe the event as it occurred.
            try:
                entity = resolve_entity(self.hass, camera["ref"], "camera")
            except RequestError:
                entity = camera["ref"]["entity_id"]
            try:
                live = resolve_entity(self.hass, camera["live"], "camera")
            except RequestError:
                live = camera["live"]["entity_id"]
            state = self.hass.states.get(entity)
            name = state.name if state else entity
            cameras.append(
                {
                    "id": key,
                    "name": name[:255],
                    "entity_id": entity,
                    "live_entity": live,
                    "requested": len(schedule),
                    "power": camera["power"],
                    "errors": [],
                }
            )
            planned.append((camera, schedule))
        if (
            not cameras
            or len(cameras) > MAX_EVENT_CAMERAS
            or sum(len(s) for _, s in planned) > MAX_EVENT_FRAMES
        ):
            raise RequestError("capture_plan_limit", 422)
        event = {
            "id": uuid4().hex,
            "rule_id": rule_id,
            "rule_revision": revision,
            "created_at": created_at,
            "name": profile["name"] or "Camera event",
            "label": sources[0]["label"]
            if sources
            else ("Test snapshot" if test else "Detection"),
            "site": profile["site"],
            "group": profile["group"],
            "cameras": cameras,
            "sources": sources,
            "primary_camera_id": profile["primary_camera_id"],
            "image_policy": profile["capture"]["image"],
            "storage": {
                key: profile["storage"][key]
                for key in ("root_id", "retention_days", "quota_mb")
            },
            "test": test,
        }
        return event, planned

    def enqueue(
        self,
        profile: dict,
        selected: list[str],
        sources: list[dict],
        rule_id: str = "",
        revision: int = 0,
        *,
        created_at: str = "",
        test: bool = False,
    ) -> str:
        if self.closed or len(self.jobs) >= MAX_JOBS:
            raise RequestError("capture_busy", 503)
        event, planned = self._payload(
            profile, selected, sources, rule_id, revision, created_at or utc_now(), test
        )
        task = self.hass.async_create_task(
            self._capture(event, deepcopy(profile), planned, self.hass.loop.time()),
            name="ha_cem capture event",
        )
        self.jobs.add(task)
        task.add_done_callback(self.jobs.discard)
        return event["id"]

    async def _capture(
        self, event: dict, profile: dict, planned: list, start: float
    ) -> None:
        key, revision = event["rule_id"], event["rule_revision"]
        event_id = event["id"]
        config = profile["capture"]
        progressed = False

        def enabled() -> bool:
            return self._allowed(key, revision)

        async def capture_camera(
            selection: dict, offsets: list[int], summary: dict
        ) -> None:
            nonlocal progressed
            if not offsets:
                summary["errors"].append("capture_not_verified_under_power_policy")
                return
            battery = selection["power"] in {"battery", "solar"}
            for sequence, offset in enumerate(offsets, 1):
                await asyncio.sleep(max(0, start + offset - self.hass.loop.time()))
                if not enabled():
                    summary["errors"].append("rule_changed")
                    return
                camera_id = summary["id"]
                if camera_id not in eligible_cameras(
                    event, await self.pauses.active(), "capture"
                ):
                    summary["errors"].append("capture_paused")
                    return
                failure = "capture_failed"
                for retry in range(1 if battery else config["retries"] + 1):
                    if retry:
                        await asyncio.sleep(0.5 * retry)
                        if not enabled() or camera_id not in eligible_cameras(
                            event, await self.pauses.active(), "capture"
                        ):
                            failure = "capture_paused_or_changed"
                            break
                    try:
                        async with asyncio.timeout(config["timeout"]):
                            data = await self.adapters.bytes(
                                event_id, selection, config
                            )
                        frame = {
                            "id": uuid4().hex,
                            "event_id": event_id,
                            "camera_id": camera_id,
                            "sequence": sequence,
                            "captured_at": utc_now(),
                            "adapter": config["method"],
                        }
                        await self.store.save_frame(frame, data)
                    except RequestError as error:
                        failure = error.code
                        if failure in {
                            "request_budget",
                            "battery_stream_not_allowed",
                            "power_policy",
                        }:
                            break
                    except Exception:
                        failure = "capture_failed"
                    else:
                        if (
                            not progressed
                            and profile["notifications"]["progressive"]
                            and not event["test"]
                        ):
                            progressed = True
                            await self.notifier.send(
                                await self.store.get(event_id),
                                profile["notifications"],
                                progression=True,
                                still_enabled=enabled,
                            )
                        break
                else:
                    summary["errors"].append(failure)
                    continue
                if failure in {
                    "request_budget",
                    "battery_stream_not_allowed",
                    "power_policy",
                    "capture_paused_or_changed",
                }:
                    summary["errors"].append(failure)
                    return

        try:
            await self.store.begin(event)
            camera_jobs = zip(planned, event["cameras"], strict=True)
            if config["parallel"]:
                async with asyncio.TaskGroup() as group:
                    for (selection, offsets), summary in camera_jobs:
                        group.create_task(capture_camera(selection, offsets, summary))
            else:
                for (selection, offsets), summary in camera_jobs:
                    await capture_camera(selection, offsets, summary)
            complete = await self.store.get(event_id)
            count = len(complete["frames"])
            requested = sum(camera["requested"] for camera in event["cameras"])
            status = (
                "completed"
                if count
                and count == requested
                and all(not camera["errors"] for camera in event["cameras"])
                else "partial"
                if count
                else "failed"
            )
            await self.store.finish(event, status)
            self.runtime.changed(None)
            if enabled() and not event["test"]:
                await self.notifier.send(
                    await self.store.get(event_id),
                    profile["notifications"],
                    still_enabled=enabled,
                )
        except asyncio.CancelledError:
            # Reconciliation marks any in-flight rows interrupted on next setup.
            raise
        except Exception as error:
            # Methods use safe public errors. Do not retain provider exceptions.
            _LOGGER.debug("Event pipeline stopped: %s", type(error).__name__)
            try:
                existing = await self.store.get(event_id)
                if existing["status"] == "capturing":
                    await self.store.finish(event, "failed")
            except RequestError:
                pass
        finally:
            self.runtime.changed(None)

    async def test_notify(
        self,
        profile: dict,
        channel: str,
        recipient: str,
        event_id: str,
    ) -> dict[str, Any]:
        if self.closed:
            raise RequestError("events_not_loaded", 503)
        if self.notifier.target(channel, recipient) is None:
            raise RequestError("unsupported_target", 422)
        config = profile["notifications"]
        selected = (
            config["email_recipients"]
            if channel == "email"
            else (config["recipients"] + config["manual_targets"])
        )
        if recipient not in selected:
            raise RequestError("recipient_not_selected", 422)
        if event_id:
            event = await self.store.get(event_id)
            if not event["test"] or event["status"] == "capturing":
                raise RequestError("select_completed_test_event", 422)
        else:
            event, _ = self._payload(
                profile, [profile["primary_camera_id"]], [], "", 0, utc_now(), True
            )
            for camera in event["cameras"]:
                camera["requested"] = 0
            await self.store.begin(event)
            await self.store.finish(event, "test_notification")
            event = await self.store.get(event["id"])
        await self.notifier.send(
            event,
            config,
            override=(channel, recipient),
            still_enabled=lambda: not self.closed,
        )
        self.runtime.changed(None)
        return await self.store.get(event["id"])

    async def close(self) -> None:
        self.closed = True
        for job in self.jobs:
            job.cancel()
        await asyncio.gather(*tuple(self.jobs), return_exceptions=True)
        await self.pauses.close()
        self.notifier.tokens.clear()
        await self.store.close()
