"""Keep the native HA boundary while the application process owns its data."""

import asyncio
from hashlib import sha1
from hmac import compare_digest
from pathlib import Path
from tempfile import TemporaryDirectory
from uuid import uuid4

import probatio as vol
from aiohttp import web
from homeassistant.components.camera import async_get_image, get_camera_from_entity_id
from homeassistant.components.http import HomeAssistantView, require_admin
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from .app_transport import ACTOR_HEADER, BRIDGE_KEY, KEY_HEADER, PROTOCOL, exchange
from .capture import frame_schedule, resolve_entity
from .const import APP_ASSET_URL, APP_REPOSITORY_URL
from .discovery import native_snapshot
from .event_store import MAX_FRAME, EventStore, jpeg_thumbnail
from .legacy import LegacyPreview
from .notify import external_url, native_target
from .repository import RequestError
from .schema import CAMERA, PROFILE, RECORD_ID, REF, text

_GITHUB_REPOSITORY_ID = sha1(
    APP_REPOSITORY_URL.lower().encode(), usedforsecurity=False
).hexdigest()[:8]
APP_ORIGINS = {
    "local": "http://local-ha-cem:8099",
    "github": f"http://{_GITHUB_REPOSITORY_ID}-ha-cem:8099",
}
WORKER_PATH = "/api/ha_cem_bridge"
ATTACHMENT_PREFIX = "media-source://ha_cem/"
CAPTURE_DEADLINE = 125


class AppLink:
    """Pair one administrator-configured secret with the local HAOS App slug."""

    def __init__(self, hass, key: str, source: str) -> None:
        self.hass = hass
        self.key = key
        self.origin = APP_ORIGINS[source]
        self.legacy = LegacyPreview(hass)
        self.attachments: dict[str, Path] = {}
        self.captures = asyncio.Semaphore(4)

    async def request(self, method, path, *, actor="", **options):
        headers = {KEY_HEADER: self.key, ACTOR_HEADER: actor}
        return await exchange(
            async_get_clientsession(self.hass),
            method,
            self.origin + path,
            headers,
            **options,
        )

    async def relay(self, request: web.Request) -> web.Response:
        from .api import body

        options = {"json": await body(request)} if request.method == "POST" else {}
        status, headers, payload = await self.request(
            request.method,
            str(request.rel_url),
            actor=request["hass_user"].id,
            **options,
        )
        headers["Cache-Control"] = "no-store"
        return web.Response(status=status, headers=headers, body=payload)

    async def capture(self, args):
        camera = CAMERA(args["camera"])
        config = PROFILE({"capture": args["config"]})["capture"]
        if not frame_schedule(camera, config):
            raise RequestError("power_policy", 422)
        source = resolve_entity(self.hass, camera["capture"], "camera")
        if config["method"] == "native":
            entity = get_camera_from_entity_id(self.hass, source)
            if camera["power"] in {"battery", "solar"} and entity.use_stream_for_stills:
                raise RequestError("battery_stream_not_allowed", 422)
            async with self.captures:
                return (
                    await async_get_image(self.hass, source, timeout=config["timeout"])
                ).content
        if config["method"] != "existing_script" or len(config["script"]) != 1:
            raise RequestError("unsupported_adapter", 422)
        script = resolve_entity(self.hass, config["script"][0], "script").split(".", 1)[
            1
        ]
        if not self.hass.services.has_service("script", script):
            raise RequestError("script_unavailable", 422)
        async with self.captures:
            temporary = await self.hass.async_add_executor_job(self.script_directory)
            try:
                path = Path(temporary.name) / "snapshot.script.jpg"
                data = {config["script_filename_field"]: str(path)}
                if config["script_camera_field"]:
                    data[config["script_camera_field"]] = source
                await self.hass.services.async_call(
                    "script", script, data, blocking=True
                )
                return await self.hass.async_add_executor_job(
                    EventStore.read_file, path
                )
            finally:
                await self.hass.async_add_executor_job(temporary.cleanup)

    def script_directory(self):
        root = Path(
            self.hass.config.path(
                ".storage", "ha_cem_events", "camera_events", "ha_cem"
            )
        )
        EventStore._directory(root)
        return TemporaryDirectory(prefix="app-", dir=root)

    async def preview(self, value):
        ref = REF(value)
        entity_id = resolve_entity(self.hass, ref, "camera")
        entry = er.async_get(self.hass).async_get(entity_id)
        if entity_id != ref["entity_id"] or (
            entry and ref["id"] != f"registry:{entry.id}"
        ):
            raise RequestError("preview_reference_changed", 422)
        camera = get_camera_from_entity_id(self.hass, entity_id)
        if camera.use_stream_for_stills or not camera.is_on:
            raise RequestError("native_still_unavailable", 422)
        async with self.captures:
            data = await camera.async_camera_image(width=240, height=160)
        if not data:
            raise RequestError("native_still_unavailable", 422)
        return await self.hass.async_add_executor_job(jpeg_thumbnail, data)

    async def notify(self, args):
        channel, recipient = args["channel"], text(255)(args["recipient"])
        target = (
            native_target(self.hass, channel, recipient)
            if channel in {"push", "email"}
            else None
        )
        if target is None:
            raise RequestError("unsupported_target", 422)
        domain, service, data = target
        payload = args["payload"]
        data.update(
            title=text(2000)(payload["title"]), message=text(16000)(payload["message"])
        )
        if service.startswith("mobile_app_") and isinstance(payload.get("data"), dict):
            data["data"] = {
                key: payload["data"][key]
                for key in (
                    "actions",
                    "clickAction",
                    "image",
                    "tag",
                    "priority",
                    "ttl",
                    "channel",
                )
                if key in payload["data"]
            }
        if channel != "email":
            await self.hass.services.async_call(domain, service, data, blocking=True)
            return
        if "html" in payload:
            data["html"] = text(32000)(payload["html"])
        temporary = await self.hass.async_add_executor_job(TemporaryDirectory)
        tokens = []
        try:
            attachments = payload.get("attachments", [])
            if not isinstance(attachments, list) or len(attachments) > 64:
                raise RequestError("invalid_attachment")
            data["attachments"] = []
            total = 0
            for item in attachments:
                source = item["media_source"]["media_content_id"]
                if not source.startswith(ATTACHMENT_PREFIX):
                    raise RequestError("invalid_attachment")
                token = source.removeprefix(ATTACHMENT_PREFIX)
                if len(token) != 32 or not all(
                    c.isascii() and (c.isalnum() or c in "-_") for c in token
                ):
                    raise RequestError("invalid_attachment")
                status, headers, content = await self.request(
                    "GET", f"/_bridge/attachment/{token}"
                )
                total += len(content)
                if (
                    status != 200
                    or headers.get("Content-Type") != "image/jpeg"
                    or len(content) > MAX_FRAME
                    or total > 28 * 1024 * 1024
                ):
                    raise RequestError("attachment_unavailable", 422)
                local_token = uuid4().hex
                path = Path(temporary.name) / f"{local_token}.jpg"
                await self.hass.async_add_executor_job(path.write_bytes, content)
                self.attachments[local_token] = path
                tokens.append(local_token)
                attachment = {
                    "media_source": {
                        "media_content_id": ATTACHMENT_PREFIX + local_token,
                        "media_content_type": "image/jpeg",
                    },
                    "filename": RECORD_ID(item["filename"].removesuffix(".jpg"))
                    + ".jpg",
                }
                if "content_id" in item:
                    attachment["content_id"] = RECORD_ID(item["content_id"])
                data["attachments"].append(attachment)
            await self.hass.services.async_call(domain, service, data, blocking=True)
        finally:
            for token in tokens:
                self.attachments.pop(token, None)
            await self.hass.async_add_executor_job(temporary.cleanup)


class WorkerView(HomeAssistantView):
    """The worker can call only the named bridge operations with both credentials."""

    url = WORKER_PATH + "/{operation}"
    name = "api:ha_cem:worker"
    requires_auth = True

    def __init__(self, state) -> None:
        self.state = state

    @require_admin
    async def post(self, request, operation):
        from .api import body

        app = self.state.app
        if not app:
            return self.json({"code": "bridge_unavailable"}, status_code=403)
        try:
            envelope = await body(request)
            key = envelope.get("key")
            if (
                not isinstance(key, str)
                or not BRIDGE_KEY.fullmatch(key)
                or not compare_digest(key, app.key)
            ):
                return self.json({"code": "bridge_unavailable"}, status_code=403)
            args = envelope.get("arguments")
            if not isinstance(args, dict):
                raise RequestError("invalid_request")
            async with asyncio.timeout(
                CAPTURE_DEADLINE if operation == "capture" else 30
            ):
                return await self.dispatch(app, operation, args)
        except RequestError as error:
            return self.json({"code": error.code}, status_code=error.status)
        except TimeoutError:
            return self.json({"code": "request_timeout"}, status_code=408)
        except (vol.Invalid, AttributeError, KeyError, TypeError, ValueError):
            return self.json({"code": "invalid_request"}, status_code=400)
        except Exception:
            return self.json({"code": "bridge_operation_failed"}, status_code=502)

    async def dispatch(self, app, operation, args):
        if operation == "ping":
            return self.json({"protocol": PROTOCOL})
        if operation == "catalog":
            catalog = native_snapshot(app.hass)
            targets = {
                channel: {
                    row["id"]: target
                    for row in catalog["recipients"]
                    if (target := native_target(app.hass, channel, row["id"]))
                    is not None
                }
                for channel in ("email", "push")
            }
            return self.json(
                {
                    "protocol": PROTOCOL,
                    "catalog": catalog,
                    "targets": targets,
                    "time_zone": app.hass.config.time_zone,
                    "external_url": external_url(app.hass),
                }
            )
        if operation == "changed":
            generation = args["generation"]
            if type(generation) is not int or generation < 1:
                raise RequestError("invalid_request")
            app.hass.bus.async_fire("ha_cem_updated", {"generation": generation})
            return self.json({})
        if operation == "notify":
            await app.notify(args)
            return self.json({})
        if operation == "legacy_scan":
            return self.json(await app.legacy.scan(args["root"], args["actor"]))
        if operation == "capture":
            content = await app.capture(args)
        elif operation == "preview":
            content = await app.preview(args["ref"])
        elif operation == "legacy_image":
            content = await app.legacy.image(
                args["token"], args["frame"], args["actor"]
            )
        else:
            raise RequestError("unknown_operation", 404)
        if not content or len(content) > MAX_FRAME:
            raise RequestError("invalid_jpeg", 422)
        return web.Response(body=content, content_type="image/jpeg")


class AppAssetView(HomeAssistantView):
    """Only public frontend code is readable without a HA bearer token."""

    url = APP_ASSET_URL
    name = "api:ha_cem:app_asset"
    requires_auth = False

    def __init__(self, state) -> None:
        self.state = state

    async def get(self, request):
        if app := self.state.app:
            try:
                status, _, content = await app.request("GET", "/_bridge/asset")
                if status == 200:
                    return web.Response(
                        body=content,
                        content_type="application/javascript",
                        headers={"Cache-Control": "no-store"},
                    )
            except (RequestError, TimeoutError):
                pass
        # The packaged panel can still show the worker's unavailable state.
        asset = Path(__file__).parent / "frontend" / "ha-cem-panel.js"
        return web.FileResponse(asset, headers={"Cache-Control": "no-store"})
