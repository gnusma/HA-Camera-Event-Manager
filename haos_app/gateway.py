"""Translate the worker's HA operations into its authenticated Core connection."""

import asyncio
import json
from itertools import count

from aiohttp import ClientSession, WSMsgType
from homeassistant.core import HomeAssistant, State

from custom_components.ha_cem.app_bridge import CAPTURE_DEADLINE, WORKER_PATH
from custom_components.ha_cem.app_transport import PROTOCOL, exchange
from custom_components.ha_cem.const import APP_GATEWAY
from custom_components.ha_cem.discovery import SENSITIVE, safe
from custom_components.ha_cem.repository import RequestError
from custom_components.ha_cem.runtime import EVENT_UPDATED, Runtime

CATALOG_EVENTS = (
    "entity_registry_updated",
    "device_registry_updated",
    "area_registry_updated",
    "label_registry_updated",
    "service_registered",
    "service_removed",
)
FIXED_EVENTS = frozenset(("state_changed", *CATALOG_EVENTS))


class CoreGateway:
    def __init__(self, session, origin, socket_url, token, key, storage) -> None:
        self.session: ClientSession = session
        self.origin = origin
        self.socket_url = socket_url
        self.token = token
        self.headers = {"Authorization": f"Bearer {token}"}
        self.key = key
        self.hass = HomeAssistant(str(storage))
        self.hass.data[APP_GATEWAY] = self
        self.runtime = None
        self.catalog: dict = {}
        self.entities: dict = {}
        self.targets: dict = {}
        self.external_url = ""
        self.ws = None
        self.next_id = count(1)
        self.bus_ids: dict[str, int] = {}
        self.bus_types: set[str] = set()
        self.bus_ready = asyncio.Event()
        self.dirty = asyncio.Event()

    async def call(self, operation, args, *, binary=False):
        status, _, content = await exchange(
            self.session,
            "POST",
            f"{self.origin}{WORKER_PATH}/{operation}",
            self.headers,
            # The Supervisor Core proxy only forwards allowlisted HTTP headers.
            json={"key": self.key, "arguments": args},
            deadline=CAPTURE_DEADLINE + 5 if operation == "capture" else 35,
        )
        if status != 200:
            code = "bridge_unavailable"
            try:
                candidate = json.loads(content).get("code", "")
                if isinstance(candidate, str) and candidate.replace("_", "").isalnum():
                    code = candidate[:60]
            except (ValueError, AttributeError):
                pass
            if status in {408, 504}:
                raise TimeoutError
            raise RequestError(code, status)
        return content if binary else json.loads(content)

    async def refresh(self):
        payload = await self.call("catalog", {})
        if payload["protocol"] != PROTOCOL:
            raise RequestError("bridge_protocol_mismatch", 503)
        self.catalog = payload["catalog"]
        self.targets = payload["targets"]
        self.entities = {entry["id"]: entry for entry in self.catalog["entities"]}
        self.external_url = payload["external_url"]
        if self.hass.config.time_zone != payload["time_zone"]:
            await self.hass.config.async_set_time_zone(payload["time_zone"])

    def snapshot(self):
        rows = []
        for row in self.catalog["entities"]:
            state = self.hass.states.get(row["entity_id"])
            flags = [
                flag
                for flag in row["flags"]
                if flag
                not in {
                    "unavailable",
                    "unknown",
                    "registry_only",
                }
            ]
            if state is None:
                flags.append("registry_only")
            elif state.state in {"unavailable", "unknown"}:
                flags.append(state.state)
            rows.append(
                row
                | {
                    "state": None
                    if state is None
                    else (
                        "[redacted]"
                        if SENSITIVE.search(state.entity_id)
                        else safe(state.state)
                    ),
                    "attributes": safe(dict(state.attributes)) if state else {},
                    "last_updated": state.last_updated.isoformat() if state else None,
                    "flags": flags,
                }
            )
        return self.catalog | {"entities": rows}

    async def capture(self, camera, config):
        return await self.call(
            "capture", {"camera": camera, "config": config}, binary=True
        )

    async def preview(self, ref):
        return await self.call("preview", {"ref": ref}, binary=True)

    async def notify(self, channel, recipient, payload):
        await self.call(
            "notify", {"channel": channel, "recipient": recipient, "payload": payload}
        )

    async def scan(self, root, actor):
        return await self.call("legacy_scan", {"root": root, "actor": actor})

    async def image(self, token, frame, actor):
        return await self.call(
            "legacy_image",
            {"token": token, "frame": frame, "actor": actor},
            binary=True,
        )

    async def socket_command(self, command, **data):
        identifier = next(self.next_id)
        await self.ws.send_json({"id": identifier, "type": command, **data})
        return identifier

    def subscribe_bus(self, event_types):
        self.bus_types = set(event_types) - FIXED_EVENTS
        self.bus_ready.set()

    async def sync_bus(self):
        while True:
            await self.bus_ready.wait()
            self.bus_ready.clear()
            for event_type in self.bus_ids.keys() - self.bus_types:
                await self.socket_command(
                    "unsubscribe_events", subscription=self.bus_ids.pop(event_type)
                )
            for event_type in self.bus_types - self.bus_ids.keys():
                self.bus_ids[event_type] = await self.socket_command(
                    "subscribe_events", event_type=event_type
                )

    def apply_state(self, data, *, initial=False):
        state = State.from_dict(data)
        if state is not None:
            self.hass.states.async_set(
                state.entity_id,
                state.state,
                state.attributes,
                timestamp=(
                    state.last_changed if initial else state.last_updated
                ).timestamp(),
            )

    async def read_events(self):
        async for message in self.ws:
            if message.type != WSMsgType.TEXT:
                continue
            packet = message.json()
            if packet["type"] != "event":
                continue
            event = packet["event"]
            kind, data = event["event_type"], event["data"]
            if kind == "state_changed":
                if data["old_state"] is None or data["new_state"] is None:
                    self.dirty.set()
                if data["new_state"] is None:
                    self.hass.states.async_remove(data["entity_id"])
                else:
                    self.apply_state(data["new_state"])
            elif kind in CATALOG_EVENTS:
                self.dirty.set()
            elif kind in self.bus_types:
                self.hass.bus.async_fire(kind, data)

    async def maintain_catalog(self):
        while True:
            try:
                async with asyncio.timeout(12):
                    await self.dirty.wait()
            except TimeoutError:
                await self.call("ping", {})
                continue
            await asyncio.sleep(0.35)
            self.dirty.clear()
            await self.refresh()
            if self.runtime:
                self.runtime.registry_changed(None)

    async def notify_panel(self, event):
        try:
            await self.call("changed", {"generation": event.data["generation"]})
        except (RequestError, TimeoutError):
            pass

    async def run(self):
        self.bus_ids.clear()
        self.bus_types.clear()
        self.dirty.clear()
        self.bus_ready.clear()
        await self.refresh()
        async with self.session.ws_connect(
            self.socket_url,
            heartbeat=15,
            max_msg_size=24 * 1024 * 1024,
        ) as socket:
            self.ws = socket
            async with asyncio.timeout(20):
                if (await socket.receive_json())["type"] != "auth_required":
                    raise RequestError("bridge_websocket_unavailable", 503)
                await socket.send_json({"type": "auth", "access_token": self.token})
                if (await socket.receive_json())["type"] != "auth_ok":
                    raise RequestError("bridge_websocket_unauthorized", 503)
            runtime = Runtime(self.hass)
            tasks = []
            unsubscribe = self.hass.bus.async_listen(EVENT_UPDATED, self.notify_panel)
            try:
                await runtime.load()
                async with asyncio.timeout(20):
                    for event_type in FIXED_EVENTS:
                        await self.socket_command(
                            "subscribe_events", event_type=event_type
                        )
                    identifier = await self.socket_command("get_states")
                    while (packet := await socket.receive_json()).get(
                        "id"
                    ) != identifier:
                        if packet["type"] == "result" and not packet.get("success"):
                            raise RequestError("bridge_subscription_failed", 503)
                    if not packet.get("success"):
                        raise RequestError("bridge_states_unavailable", 503)
                    for entity_id in self.hass.states.async_entity_ids():
                        self.hass.states.async_remove(entity_id)
                    for data in packet["result"]:
                        self.apply_state(data, initial=True)
                runtime.start()
                self.runtime = runtime
                tasks = [
                    asyncio.create_task(task())
                    for task in (
                        self.read_events,
                        self.maintain_catalog,
                        self.sync_bus,
                    )
                ]
                done, _ = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
                for task in done:
                    task.result()
            finally:
                self.runtime = None
                for task in tasks:
                    task.cancel()
                await asyncio.gather(*tasks, return_exceptions=True)
                unsubscribe()
                await runtime.close()
                self.ws = None
