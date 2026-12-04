"""Use the Supervisor's Core proxy without a custom integration in Core."""

import asyncio
import json
from contextlib import asynccontextmanager
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace

from homeassistant.core import State

from custom_components.ha_cem.app_transport import exchange
from custom_components.ha_cem.capture import frame_schedule, resolve_entity
from custom_components.ha_cem.discovery import catalog_from_registry, safe
from custom_components.ha_cem.event_store import EventStore, jpeg_thumbnail
from custom_components.ha_cem.legacy import LegacyPreview
from custom_components.ha_cem.repository import RequestError

from .gateway import CoreGateway
from .smtp_delivery import SMTP_DESTINATION

ENTITY_FIELDS = {
    "id": "",
    "entity_id": "",
    "device_id": None,
    "name": None,
    "original_name": None,
    "disabled_by": None,
    "hidden_by": None,
    "config_entry_id": None,
    "platform": "",
    "area_id": None,
    "labels": [],
    "entity_category": None,
    "supported_features": 0,
}


class StandaloneGateway(CoreGateway):
    """Keep the shared monitoring runtime connected to supported Core APIs."""

    standalone = True

    def __init__(self, session, origin, socket_url, token, storage, slug, smtp=None):
        super().__init__(session, origin, socket_url, token, storage)
        self.panel_path = f"/app/{slug}"
        self.hass.config.media_dirs = {"local": "/media"}
        self.legacy = LegacyPreview(self.hass, use_gateway=False)
        self.revision = 0
        self.services = {}
        self.smtp = smtp

    @asynccontextmanager
    async def commands(self):
        """Keep catalog replies independent of the runtime's event reader."""
        async with (
            asyncio.timeout(35),
            self.session.ws_connect(
                self.socket_url, max_msg_size=24 * 1024 * 1024
            ) as socket,
        ):
            if (await socket.receive_json()).get("type") != "auth_required":
                raise RequestError("core_websocket_unavailable", 503)
            await socket.send_json({"type": "auth", "access_token": self.token})
            if (await socket.receive_json()).get("type") != "auth_ok":
                raise RequestError("core_websocket_unauthorized", 503)

            async def command(kind):
                identifier = next(self.next_id)
                await socket.send_json({"id": identifier, "type": kind})
                response = await socket.receive_json()
                if response.get("id") != identifier or not response.get("success"):
                    raise RequestError("core_catalog_unavailable", 503)
                return response["result"]

            yield command

    async def refresh(self):
        async with self.commands() as command:
            registry = await command("config/entity_registry/list")
            devices = await command("config/device_registry/list")
            area_rows = await command("config/area_registry/list")
            label_rows = await command("config/label_registry/list")
            entry_rows = await command("config_entries/get")
            self.services = await command("get_services")
            config = await command("get_config")
            state_rows = self.hass.states.async_all()
            if self.runtime is None:
                state_rows = [
                    State.from_dict(item) for item in await command("get_states")
                ]
        entries = {item["entry_id"]: item["domain"] for item in entry_rows}
        device_rows = []
        for item in devices:
            entry_ids = item.get("config_entries") or []
            if item.get("config_entry_id"):
                entry_ids = [item["config_entry_id"]]
            device_rows.append(
                {
                    "id": item["id"],
                    "name": safe(
                        item.get("name_by_user") or item.get("name") or "Unnamed device"
                    ),
                    "manufacturer": safe(item.get("manufacturer") or ""),
                    "model": safe(item.get("model") or ""),
                    "area_id": item.get("area_id") or "",
                    "labels": sorted(item.get("labels") or []),
                    "via_device_id": item.get("via_device_id") or "",
                    "config_entries": entry_ids,
                    "integrations": sorted(
                        {entries[key] for key in entry_ids if key in entries}
                    ),
                    "disabled": item.get("disabled_by") or "",
                }
            )
        self.catalog = catalog_from_registry(
            [
                SimpleNamespace(
                    **(
                        ENTITY_FIELDS
                        | {key: item[key] for key in ENTITY_FIELDS if key in item}
                    )
                )
                for item in registry
            ],
            [state for state in state_rows if state is not None],
            device_rows,
            entries,
            self.services,
            [{"id": area["area_id"], "name": safe(area["name"])} for area in area_rows],
            [
                {"id": label["label_id"], "name": safe(label["name"])}
                for label in label_rows
            ],
        )
        self.entities = {entry["id"]: entry for entry in self.catalog["entities"]}
        self.external_url = config.get("external_url") or ""
        if self.hass.config.time_zone != config["time_zone"]:
            await self.hass.config.async_set_time_zone(config["time_zone"])

    def snapshot(self):
        catalog = super().snapshot()
        destinations = []
        for recipient in catalog["recipients"]:
            target = self.push_target(recipient["id"])
            destinations.append(recipient | {"usable": target is not None})
        if self.smtp:
            destinations.append(
                {
                    "id": SMTP_DESTINATION,
                    "name": "Camera Event Manager SMTP",
                    "kind": "email_action",
                    "usable": True,
                    "platform": "unknown",
                    "delivery": "unverified",
                    "attachments": "unverified",
                }
            )
        return catalog | {"recipients": destinations}

    def notification_target(self, channel, recipient):
        if channel == "email" and recipient == SMTP_DESTINATION and self.smtp:
            return "smtp", "send_message", {}
        return self.push_target(recipient) if channel == "push" else None

    def push_target(self, recipient):
        service = recipient.removeprefix("action:").removeprefix("notify.")
        if service.startswith("mobile_app_") and service in self.services.get(
            "notify", {}
        ):
            return "notify", service, {}
        row = self.entities.get(recipient)
        if (
            row
            and row["domain"] == "notify"
            and row["platform"] != "smtp"
            and row["integration"] != "smtp"
            and not row["disabled"]
            and "send_message" in self.services.get("notify", {})
            and (state := self.hass.states.get(row["entity_id"]))
            and state.state not in {"unknown", "unavailable"}
        ):
            return "notify", "send_message", {"entity_id": row["entity_id"]}
        return None

    async def core_request(self, method, path, *, binary=False, deadline=25, **options):
        status, _, content = await exchange(
            self.session,
            method,
            f"{self.origin}/api/{path}",
            self.headers,
            deadline=deadline,
            **options,
        )
        if status != 200:
            raise RequestError("core_request_failed", 502)
        return content if binary else json.loads(content)

    async def ping(self):
        return await self.core_request("GET", "")

    async def notify_panel(self, _event):
        self.revision += 1

    async def capture(self, camera, config):
        if not frame_schedule(camera, config):
            raise RequestError("power_policy", 422)
        source = resolve_entity(self.hass, camera["capture"], "camera")
        if config["method"] == "native":
            if camera["power"] in {"battery", "solar"}:
                raise RequestError("battery_native_proxy_unverified", 422)
            return await self.core_request(
                "GET", f"camera_proxy/{source}", binary=True, deadline=config["timeout"]
            )
        if config["method"] != "existing_script" or len(config["script"]) != 1:
            raise RequestError("unsupported_adapter", 422)
        script = resolve_entity(self.hass, config["script"][0], "script").split(".", 1)[
            1
        ]
        if script not in self.services.get("script", {}):
            raise RequestError("script_unavailable", 422)
        root = Path("/share/ha_cem_capture")
        await asyncio.to_thread(EventStore._directory, root)
        temporary = await asyncio.to_thread(
            TemporaryDirectory, prefix="capture-", dir=root
        )
        try:
            path = Path(temporary.name) / "snapshot.jpg"
            payload = {config["script_filename_field"]: str(path)}
            if config["script_camera_field"]:
                payload[config["script_camera_field"]] = source
            await self.core_request(
                "POST",
                f"services/script/{script}",
                json=payload,
                deadline=config["timeout"],
            )
            return await asyncio.to_thread(EventStore.read_file, path)
        finally:
            await asyncio.to_thread(temporary.cleanup)

    async def preview(self, ref):
        entity_id = resolve_entity(self.hass, ref, "camera")
        if entity_id != ref["entity_id"]:
            raise RequestError("preview_reference_changed", 422)
        data = await self.core_request(
            "GET",
            f"camera_proxy/{entity_id}",
            binary=True,
            params={"width": "240", "height": "160"},
            deadline=7,
        )
        return await asyncio.to_thread(jpeg_thumbnail, data)

    async def notify(self, channel, recipient, payload):
        target = self.notification_target(channel, recipient)
        if target is None:
            raise RequestError("notification_destination_unavailable", 422)
        if channel == "email":
            notifier = self.runtime.events.notifier
            images = []
            for item in payload.get("attachments", []):
                identity = item["media_source"]["media_content_id"]
                path = notifier.take_attachment(
                    identity.removeprefix("media-source://ha_cem/")
                )
                if path is None:
                    raise RequestError("attachment_unavailable", 422)
                images.append(
                    (item, await asyncio.to_thread(EventStore.read_file, path))
                )
            await asyncio.to_thread(self.smtp.send, payload, images)
            return
        domain, service, parameters = target
        await self.core_request(
            "POST", f"services/{domain}/{service}", json=payload | parameters
        )

    async def scan(self, root, actor):
        return await self.legacy.scan(root, actor)

    async def image(self, token, frame, actor):
        return await self.legacy.image(token, frame, actor)
