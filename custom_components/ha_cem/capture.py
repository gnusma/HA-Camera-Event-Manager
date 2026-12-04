"""Event-time camera snapshots through approved native or script adapters."""

import asyncio
from pathlib import Path
from time import time
from uuid import uuid4

from homeassistant.components.camera import async_get_image, get_camera_from_entity_id
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er

from .const import APP_GATEWAY
from .event_store import EventStore, jpeg_thumbnail
from .health_db import take_request
from .repository import RequestError


def resolve_entity(hass: HomeAssistant, ref: dict, domain: str) -> str:
    gateway = hass.data.get(APP_GATEWAY)
    if gateway is not None and ref["id"].startswith("registry:"):
        row = gateway.entities.get(ref["id"])
        if not row or row["disabled"] or row["domain"] != domain:
            raise RequestError("entity_unavailable", 422)
        entity_id = row["entity_id"]
    elif ref["id"].startswith("registry:"):
        entry = er.async_get(hass).async_get(ref["id"].removeprefix("registry:"))
        if not entry or entry.disabled_by or entry.domain != domain:
            raise RequestError("entity_unavailable", 422)
        entity_id = entry.entity_id
    elif ref["id"] == f"state:{ref['entity_id']}" and ref["entity_id"].startswith(
        f"{domain}."
    ):
        entity_id = ref["entity_id"]
    else:
        raise RequestError("entity_unavailable", 422)
    state = hass.states.get(entity_id)
    if not state or state.state in {"unavailable", "unknown"}:
        raise RequestError("entity_unavailable", 422)
    return entity_id


def frame_schedule(camera: dict, config: dict, *, test: bool = False) -> list[int]:
    if config["method"] == "unsupported" or camera["power"] == "unknown":
        return []
    if camera["power"] in {"battery", "solar"}:
        return [0] if camera["wake_allowed"] else []
    if test:
        return [0]
    return config["offsets"][: camera["frame_override"] or config["frames"]]


def request_limit(selection: dict) -> int:
    if limit := selection.get("request_budget"):
        return limit
    if selection["power"] in {"battery", "solar"}:
        return 3
    return 12 if selection["connection"] in {"cloud", "hybrid", "unknown"} else 0


class CaptureAdapters:
    def __init__(self, hass: HomeAssistant, store: EventStore) -> None:
        self.hass = hass
        self.store = store
        self.workers = asyncio.Semaphore(4)
        self.camera_locks = [asyncio.Lock() for _ in range(64)]
        self.preview_lock = asyncio.Lock()
        self.limits: dict[str, int] = {}

    def configure(self, rules: list[dict]) -> None:
        self.limits = {}
        for rule in rules:
            if rule["mode"] != "operate":
                continue
            for selection in rule["profile"]["cameras"]:
                key = selection["capture"]["id"]
                if limit := request_limit(selection):
                    self.limits[key] = min(self.limits.get(key, limit), limit)

    async def take_budget(self, key: str, selection: dict) -> None:
        requested = request_limit(selection)
        shared = self.limits.get(key, 0)
        limit = min(requested, shared) if requested and shared else requested or shared
        await self.store.run(take_request, key, int(time() // 60), limit)

    async def preview(self, ref: dict) -> bytes:
        """Request one native still from an explicitly confirmed local mains camera."""
        entity_id = resolve_entity(self.hass, ref, "camera")
        if gateway := self.hass.data.get(APP_GATEWAY):
            key = ref["id"]
            if self.preview_lock.locked():
                raise RequestError("preview_busy", 409)
            async with (
                asyncio.timeout(8),
                self.preview_lock,
                self.camera_locks[hash(key) % len(self.camera_locks)],
                self.workers,
            ):
                await self.store.run(
                    take_request, key, int(time() // 60), self.limits.get(key, 0)
                )
                return await gateway.preview(ref)
        entry = er.async_get(self.hass).async_get(entity_id)
        if entity_id != ref["entity_id"] or (
            entry and ref["id"] != f"registry:{entry.id}"
        ):
            raise RequestError("preview_reference_changed", 422)
        if self.preview_lock.locked():
            raise RequestError("preview_busy", 409)
        key = ref["id"]
        async with (
            asyncio.timeout(8),
            self.preview_lock,
            self.camera_locks[hash(key) % len(self.camera_locks)],
            self.workers,
        ):
            try:
                camera = get_camera_from_entity_id(self.hass, entity_id)
            except HomeAssistantError:
                raise RequestError("native_still_unavailable", 422) from None
            if camera.use_stream_for_stills or not camera.is_on:
                raise RequestError("native_still_unavailable", 422)
            await self.store.run(
                take_request, key, int(time() // 60), self.limits.get(key, 0)
            )
            try:
                data = await camera.async_camera_image(width=240, height=160)
            except TimeoutError:
                raise
            except Exception:
                raise RequestError("native_still_unavailable", 422) from None
            if not data:
                raise RequestError("native_still_unavailable", 422)
            return await self.hass.async_add_executor_job(jpeg_thumbnail, data)

    def _output(self, event_id: str) -> Path:
        target = self.store.path(event_id, uuid4().hex)
        self.store._directory(target.parent)
        return target.with_suffix(".script.jpg")

    async def bytes(self, event_id: str, selection: dict, config: dict) -> bytes:
        source = resolve_entity(self.hass, selection["capture"], "camera")
        battery = selection["power"] in {"battery", "solar"}
        if not frame_schedule(selection, config):
            raise RequestError("power_policy", 422)
        key = selection["capture"]["id"]
        async with self.camera_locks[hash(key) % len(self.camera_locks)], self.workers:
            if gateway := self.hass.data.get(APP_GATEWAY):
                await self.take_budget(key, selection)
                return await gateway.capture(selection, config)
            if config["method"] == "native":
                if (
                    battery
                    and get_camera_from_entity_id(
                        self.hass, source
                    ).use_stream_for_stills
                ):
                    raise RequestError("battery_stream_not_allowed", 422)
                await self.take_budget(key, selection)
                result = await async_get_image(
                    self.hass, source, timeout=config["timeout"]
                )
                return result.content
            if config["method"] != "existing_script" or len(config["script"]) != 1:
                raise RequestError("unsupported_adapter", 422)
            script = resolve_entity(self.hass, config["script"][0], "script").split(
                ".", 1
            )[1]
            if not self.hass.services.has_service("script", script):
                raise RequestError("script_unavailable", 422)
            await self.take_budget(key, selection)
            target = await self.hass.async_add_executor_job(self._output, event_id)
            data = {config["script_filename_field"]: str(target)}
            if config["script_camera_field"]:
                data[config["script_camera_field"]] = source
            try:
                await self.hass.services.async_call(
                    "script", script, data, blocking=True
                )
                return await self.hass.async_add_executor_job(
                    self.store.read_file, target
                )
            finally:
                await self.hass.async_add_executor_job(target.unlink, True)
