"""Admin-only metadata and disabled-draft APIs. No executable actions."""

import asyncio
import json
from base64 import b64encode
from datetime import UTC, datetime
from functools import wraps
from typing import Any
from zoneinfo import ZoneInfo

import probatio as vol
from aiohttp import web
from homeassistant.components.http import HomeAssistantView, require_admin
from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse, callback
from homeassistant.exceptions import HomeAssistantError, Unauthorized

from .const import APP_GATEWAY, DOMAIN, MILESTONE, VERSION
from .discovery import snapshot
from .event_store import UUID
from .models import IntegrationState
from .pauses import PAUSE_CHANGE, utc_now
from .repository import RequestError
from .retention import POLICY, save_policy
from .runtime import Runtime
from .schema import (
    MAX_BODY,
    PROFILE,
    RECORD_ID,
    REF,
    REPLAY,
    REVISION,
    RULE_MODE,
    number,
    text,
)


def errors(function):
    """Never return validation inputs or exception details to the browser."""

    @wraps(function)
    async def wrapped(self, *args, **kwargs):
        try:
            return await function(self, *args, **kwargs)
        except RequestError as error:
            return self.json(
                {"code": error.code, "message": error.code.replace("_", " ")},
                status_code=error.status,
            )
        except (vol.Invalid, ValueError, TypeError):
            return self.json(
                {
                    "code": "invalid_request",
                    "message": "Request does not match the supported schema",
                },
                status_code=400,
            )
        except TimeoutError:
            return self.json(
                {"code": "request_timeout", "message": "Request timed out"},
                status_code=408,
            )

    return wrapped


async def body(request: web.Request) -> dict[str, Any]:
    if request.content_type != "application/json":
        raise RequestError("json_required", 415)
    data = bytearray()
    async with asyncio.timeout(10):
        async for chunk in request.content.iter_chunked(8192):
            data.extend(chunk)
            if len(data) > MAX_BODY:
                raise RequestError("body_too_large", 413)
    result = json.loads(data)
    if not isinstance(result, dict):
        raise RequestError("invalid_request")
    return result


class BaseView(HomeAssistantView):
    """Process-lifetime routes are inert whenever their entry is unloaded."""

    requires_auth = True

    def __init__(self, state: IntegrationState) -> None:
        self.state = state
        for method in ("get", "post"):
            if handler := getattr(self, method, None):
                setattr(self, method, self._route(handler))

    def _route(self, handler):
        @wraps(handler)
        async def route(request, **matches):
            if not (app := self.state.app):
                return await handler(request, **matches)
            if not request["hass_user"].is_admin:
                raise Unauthorized
            try:
                return await app.relay(request)
            except RequestError as error:
                return self.json({"code": error.code}, status_code=error.status)
            except TimeoutError:
                return self.json({"code": "request_timeout"}, status_code=408)
            except (ValueError, TypeError):
                return self.json({"code": "invalid_request"}, status_code=400)

        return route

    def runtime(self) -> Runtime:
        if self.state.active_entry_id is None or self.state.runtime is None:
            raise RequestError("not_loaded", 503)
        self.state.runtime.ensure_active()
        return self.state.runtime


class FoundationStatusView(BaseView):
    url = "/api/ha_cem/status"
    name = "api:ha_cem:status"

    @require_admin
    @errors
    async def get(self, request: web.Request) -> web.Response:
        runtime = self.runtime()
        return self.json(
            {
                "schema_version": 1,
                "integration_version": VERSION,
                **(
                    {"deployment": "haos_app"}
                    if runtime.hass.data.get(APP_GATEWAY)
                    else {}
                ),
                "milestone": MILESTONE,
                "monitoring_available": True,
                "generation": runtime.generation,
                "capabilities": {
                    "discovery": True,
                    "disabled_drafts": True,
                    "activation": True,
                    "rule_evaluation": True,
                    "rule_simulation": True,
                    "capture": True,
                    "health": True,
                    "notifications": True,
                    "pause_timers": True,
                    "archive": True,
                    "retention_preview": True,
                },
            }
        )


class DiscoveryView(BaseView):
    url = "/api/ha_cem/discovery"
    name = "api:ha_cem:discovery"

    @require_admin
    @errors
    async def get(self, request: web.Request) -> web.Response:
        query = vol.Schema(
            {
                vol.Optional("snapshot_id", default=""): text(64),
                vol.Optional("offset", default="0"): vol.All(
                    vol.Coerce(int), number(0, 1000000)
                ),
                vol.Optional("limit", default="200"): vol.All(
                    vol.Coerce(int), number(1, 200)
                ),
            }
        )(dict(request.query))
        return self.json(
            self.runtime().discovery(
                query["snapshot_id"], query["offset"], query["limit"]
            )
        )


class DraftsView(BaseView):
    url = "/api/ha_cem/drafts"
    name = "api:ha_cem:drafts"

    @require_admin
    @errors
    async def get(self, request: web.Request) -> web.Response:
        runtime = self.runtime()
        return self.json(
            {**runtime.repository.listing(), "defaults": runtime.repository.defaults()}
        )

    @require_admin
    @errors
    async def post(self, request: web.Request) -> web.Response:
        payload = await body(request)
        runtime = self.runtime()
        if "profile" in payload:
            payload["profile"] = runtime.normalize_profile(payload["profile"])
        draft = await runtime.repository.save(payload)
        runtime.changed(None)
        return self.json(
            {
                "schema_version": 1,
                "draft": draft,
                "validation": runtime.validate(draft["profile"], draft["id"]),
            }
        )


class DraftView(BaseView):
    url = "/api/ha_cem/drafts/{draft_id}"
    name = "api:ha_cem:draft"

    @require_admin
    @errors
    async def get(self, request: web.Request, draft_id: str) -> web.Response:
        runtime = self.runtime()
        draft = runtime.repository.get(draft_id)
        return self.json(
            {
                "schema_version": 1,
                "draft": draft,
                "validation": runtime.validate(draft["profile"], draft["id"]),
            }
        )

    @require_admin
    @errors
    async def delete(self, request: web.Request, draft_id: str) -> web.Response:
        payload = vol.Schema({vol.Required("revision"): number(1, 2**31 - 1)})(
            await body(request)
        )
        runtime = self.runtime()
        await runtime.repository.delete(draft_id, payload["revision"])
        runtime.changed(None)
        return self.json({"schema_version": 1, "deleted": True})


class ValidationView(BaseView):
    url = "/api/ha_cem/validate"
    name = "api:ha_cem:validate"

    @require_admin
    @errors
    async def post(self, request: web.Request) -> web.Response:
        payload = vol.Schema(
            {vol.Required("profile"): PROFILE, vol.Optional("id", default=""): text(64)}
        )(await body(request))
        return self.json(self.runtime().validate(payload["profile"], payload["id"]))


class SettingsView(BaseView):
    url = "/api/ha_cem/settings"
    name = "api:ha_cem:settings"

    @require_admin
    @errors
    async def get(self, request: web.Request) -> web.Response:
        return self.json(self.runtime().settings())

    @require_admin
    @errors
    async def post(self, request: web.Request) -> web.Response:
        payload = vol.Schema(
            {
                vol.Required("revision"): number(0, 2**31 - 1),
                vol.Required("values"): dict,
            }
        )(await body(request))
        runtime = self.runtime()
        settings = await runtime.repository.settings(
            payload["revision"], payload["values"]
        )
        runtime.changed(None)
        return self.json({"schema_version": 1, **settings})


class SimulationView(BaseView):
    url = "/api/ha_cem/simulate"
    name = "api:ha_cem:simulate"

    @require_admin
    @errors
    async def post(self, request: web.Request) -> web.Response:
        payload = REPLAY(await body(request))
        return self.json(self.runtime().simulate(payload))


RULE_CHANGE = vol.Schema(
    {
        vol.Required("id"): RECORD_ID,
        vol.Required("revision"): REVISION,
        vol.Optional("draft_revision", default=0): REVISION,
        vol.Required("operation"): vol.In(["apply", "mode", "restore", "delete"]),
        vol.Optional("mode", default="disabled"): RULE_MODE,
        vol.Optional("confirmed", default=False): bool,
    }
)


class RulesView(BaseView):
    url = "/api/ha_cem/rules"
    name = "api:ha_cem:rules"

    @require_admin
    @errors
    async def get(self, request: web.Request) -> web.Response:
        runtime = self.runtime()
        return self.json(
            {
                "schema_version": 1,
                "rules": [
                    {
                        key: rule[key]
                        for key in (
                            "id",
                            "revision",
                            "draft_revision",
                            "mode",
                            "updated_at",
                        )
                    }
                    | {
                        "name": rule["profile"]["name"],
                        "can_restore": rule["previous"] is not None,
                        "status": runtime.observation.status.get(
                            rule["id"], rule["mode"]
                        ),
                    }
                    for rule in runtime.repository.records("rules")
                ],
                "recent": list(runtime.observation.recent)[:20],
            }
        )

    @require_admin
    @errors
    async def post(self, request: web.Request) -> web.Response:
        data = RULE_CHANGE(await body(request))
        runtime = self.runtime()
        if not data["confirmed"]:
            raise RequestError("confirmation_required")
        key, revision, operation = data["id"], data["revision"], data["operation"]
        if operation == "delete":
            await runtime.repository.delete_record("rules", key, revision)
        else:
            await runtime.repository.commit_rule(
                key,
                revision,
                data["draft_revision"],
                data["mode"],
                operation,
                lambda profile: runtime.commit_check(profile, key, data["mode"]),
            )
        runtime.configure_rules()
        runtime.changed(None)
        return self.json({"schema_version": 1, "saved": True})


class LibraryView(BaseView):
    url = "/api/ha_cem/library"
    name = "api:ha_cem:library"

    @require_admin
    @errors
    async def get(self, request: web.Request) -> web.Response:
        return self.json(
            {"schema_version": 1, "items": self.runtime().repository.records("library")}
        )

    @require_admin
    @errors
    async def post(self, request: web.Request) -> web.Response:
        data = await body(request)
        runtime = self.runtime()
        item = await runtime.repository.save_library(data)
        runtime.changed(None)
        return self.json({"schema_version": 1, "item": item})

    @require_admin
    @errors
    async def delete(self, request: web.Request) -> web.Response:
        data = vol.Schema(
            {vol.Required("id"): RECORD_ID, vol.Required("revision"): REVISION}
        )(await body(request))
        runtime = self.runtime()
        await runtime.repository.delete_record("library", data["id"], data["revision"])
        runtime.changed(None)
        return self.json({"schema_version": 1, "deleted": True})


class EventListView(BaseView):
    url = "/api/ha_cem/events"
    name = "api:ha_cem:events"

    @require_admin
    @errors
    async def get(self, request: web.Request) -> web.Response:
        query = vol.Schema(
            {
                vol.Optional("rule_id", default=""): vol.Any("", RECORD_ID),
                vol.Optional("offset", default="0"): vol.All(
                    vol.Coerce(int), number(0, 10000)
                ),
                vol.Optional("camera", default=""): text(160),
                vol.Optional("site", default=""): text(120),
                vol.Optional("detection", default=""): text(255),
                vol.Optional("status", default=""): vol.In(
                    [
                        "",
                        "capturing",
                        "completed",
                        "partial",
                        "failed",
                        "interrupted",
                        "test_notification",
                    ]
                ),
                vol.Optional("reviewed", default=""): vol.In(["", "true", "false"]),
                vol.Optional("protected", default=""): vol.In(["", "true", "false"]),
                vol.Optional("favorite", default=""): vol.In(["", "true", "false"]),
                vol.Optional("from", default=""): text(10),
                vol.Optional("before", default=""): text(10),
                vol.Optional("cursor", default=""): text(100),
            }
        )(dict(request.query))
        runtime = self.runtime()
        local = ZoneInfo(runtime.hass.config.time_zone)
        for field in ("from", "before"):
            if query[field]:
                query[field] = (
                    datetime.strptime(query[field], "%Y-%m-%d")
                    .replace(tzinfo=local)
                    .astimezone(UTC)
                    .isoformat()
                )
        if query["from"] and query["before"] and query["from"] >= query["before"]:
            raise RequestError("invalid_date_range")
        for field in ("reviewed", "protected", "favorite"):
            query[field] = (query[field] == "true") if query[field] else None
        if query["cursor"]:
            stamp, separator, key = query["cursor"].partition("|")
            if not separator or not UUID.fullmatch(key) or query["offset"]:
                raise RequestError("invalid_cursor")
            parsed = datetime.fromisoformat(stamp)
            if parsed.utcoffset() is None:
                raise RequestError("invalid_cursor")
            query["cursor"] = (parsed.astimezone(UTC).isoformat(), key)
        value = await runtime.events.store.gallery(query)
        response = self.json(value)
        response.headers["Cache-Control"] = "no-store"
        return response


class EventChoicesView(BaseView):
    url = "/api/ha_cem/event_choices"
    name = "api:ha_cem:event_choices"

    @require_admin
    @errors
    async def get(self, request: web.Request) -> web.Response:
        return private(self.json(await self.runtime().events.store.choices()))


class ExactEventView(BaseView):
    url = "/api/ha_cem/events/{event_id:[0-9a-f]{32}}"
    name = "api:ha_cem:event"

    @require_admin
    @errors
    async def get(self, request: web.Request, event_id: str) -> web.Response:
        event = await self.runtime().events.store.get(event_id)
        response = self.json({"schema_version": 1, "event": event})
        response.headers["Cache-Control"] = "no-store"
        return response

    @require_admin
    @errors
    async def post(self, request: web.Request, event_id: str) -> web.Response:
        values = vol.Schema(
            {
                vol.Required("revision"): REVISION,
                vol.Optional("reviewed"): bool,
                vol.Optional("favorite"): bool,
                vol.Optional("protected"): bool,
                vol.Optional("tags"): vol.All([text(32)], vol.Length(max=12)),
                vol.Optional("notes"): text(2000),
                vol.Optional("retention_days"): number(0, 3650),
            }
        )(await body(request))
        runtime = self.runtime()
        metadata = await runtime.events.store.annotate(event_id, values)
        runtime.changed(None)
        return private(self.json({"schema_version": 1, "metadata": metadata}))


def private(response: web.Response) -> web.Response:
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


def jpeg_response(view: BaseView, data: bytes, as_json: bool) -> web.Response:
    response = (
        view.json({"schema_version": 1, "jpeg": b64encode(data).decode("ascii")})
        if as_json
        else web.Response(body=data, content_type="image/jpeg")
    )
    return private(response)


class CameraPreviewView(BaseView):
    url = "/api/ha_cem/camera_preview"
    name = "api:ha_cem:camera_preview"

    @require_admin
    @errors
    async def post(self, request: web.Request) -> web.Response:
        data = vol.Schema(
            {
                vol.Required("camera"): REF,
                vol.Required("confirmed_local_mains"): vol.All(bool, vol.In([True])),
            }
        )(await body(request))
        runtime = self.runtime()
        key = data["camera"]["id"]
        repository = runtime.repository
        cameras = [
            camera
            for kind in ("drafts", "rules")
            for record in repository.records(kind)
            for camera in record["profile"]["cameras"]
        ] + [
            item["value"]
            for item in repository.records("library")
            if item["kind"] == "camera"
        ]
        if any(
            key in (camera["ref"]["id"], camera["capture"]["id"], camera["live"]["id"])
            and (
                camera["power"] in {"battery", "solar"}
                or camera["connection"] in {"cloud", "hybrid"}
            )
            for camera in cameras
        ):
            raise RequestError("preview_power_policy", 422)
        if any(
            pause["channel"] == "capture"
            and (pause["scope"], pause["scope_id"]) in {("global", ""), ("camera", key)}
            for pause in await runtime.events.pauses.active()
        ):
            raise RequestError("preview_capture_paused", 409)
        return jpeg_response(
            self, await runtime.events.adapters.preview(data["camera"]), True
        )


class FrameView(BaseView):
    url = "/api/ha_cem/events/{event_id:[0-9a-f]{32}}/frames/{frame_id:[0-9a-f]{32}}"
    name = "api:ha_cem:frame"

    @require_admin
    @errors
    async def get(
        self, request: web.Request, event_id: str, frame_id: str
    ) -> web.Response:
        store = self.runtime().events.store
        getter = (
            store.thumbnail if request.query.get("thumb") == "1" else store.read_frame
        )
        return jpeg_response(
            self,
            await getter(event_id, frame_id),
            request.query.get("format") == "json",
        )


class ArchiveView(BaseView):
    url = "/api/ha_cem/archive"
    name = "api:ha_cem:archive"

    @require_admin
    @errors
    async def get(self, request: web.Request) -> web.Response:
        return private(self.json(await self.runtime().archive.status()))

    @require_admin
    @errors
    async def post(self, request: web.Request) -> web.Response:
        payload = vol.Schema(
            {
                vol.Required("revision"): REVISION,
                vol.Required("values"): POLICY,
                vol.Optional("confirmed", default=False): bool,
            }
        )(await body(request))
        if payload["values"]["automatic"] and not payload["confirmed"]:
            raise RequestError("confirmation_required")
        runtime = self.runtime()
        await runtime.events.store.run(
            save_policy, payload["revision"], payload["values"]
        )
        runtime.changed(None)
        return private(self.json(await runtime.archive.status()))


class HealthView(BaseView):
    url = "/api/ha_cem/health"
    name = "api:ha_cem:health"

    @require_admin
    @errors
    async def get(self, request: web.Request) -> web.Response:
        query = vol.Schema({vol.Optional("site", default=""): text(120)})(
            dict(request.query)
        )
        return private(self.json(await self.runtime().health.status(query["site"])))

    @require_admin
    @errors
    async def post(self, request: web.Request) -> web.Response:
        payload = vol.Schema(
            {
                vol.Required("rule_id"): RECORD_ID,
                vol.Required("recipient"): text(255),
                vol.Required("confirmed"): True,
            }
        )(await body(request))
        sent = await self.runtime().health.test(
            payload["rule_id"], payload["recipient"]
        )
        return private(self.json({"schema_version": 1, "submitted": sent}))


class ArchiveVerifyView(BaseView):
    url = "/api/ha_cem/archive/verify"
    name = "api:ha_cem:archive_verify"

    @require_admin
    @errors
    async def post(self, request: web.Request) -> web.Response:
        vol.Schema({vol.Required("root"): "managed_default"})(await body(request))
        return private(self.json(await self.runtime().archive.verify_storage()))


class CleanupView(BaseView):
    url = "/api/ha_cem/retention"
    name = "api:ha_cem:retention"

    @require_admin
    @errors
    async def post(self, request: web.Request) -> web.Response:
        payload = vol.Schema(
            {
                vol.Required("operation"): vol.In(["preview", "execute", "retry"]),
                vol.Optional("token"): RECORD_ID,
                vol.Optional("confirmed", default=False): bool,
            }
        )(await body(request))
        archive = self.runtime().archive
        actor = request["hass_user"].id
        if payload["operation"] == "preview":
            return private(self.json(await archive.preview(actor)))
        if not payload["confirmed"]:
            raise RequestError("confirmation_required")
        if payload["operation"] == "retry":
            await archive.recover()
            return private(self.json(await archive.status()))
        if not payload.get("token"):
            raise RequestError("stale_cleanup_plan", 409)
        report = await archive.execute(payload["token"], actor)
        return private(self.json({"schema_version": 1, "run": report}))


class LegacyView(BaseView):
    url = "/api/ha_cem/legacy"
    name = "api:ha_cem:legacy"

    @require_admin
    @errors
    async def get(self, request: web.Request) -> web.Response:
        root = vol.Schema({vol.Required("root"): vol.In(["local", "camera_events"])})(
            dict(request.query)
        )["root"]
        rows = await self.runtime().legacy.scan(root, request["hass_user"].id)
        return private(self.json(rows))


class LegacyFrameView(BaseView):
    url = "/api/ha_cem/legacy/{token:[0-9a-f]{32}}/{frame:[0-9a-f]{32}}"
    name = "api:ha_cem:legacy_frame"

    @require_admin
    @errors
    async def get(self, request: web.Request, token: str, frame: str) -> web.Response:
        data = await self.runtime().legacy.image(token, frame, request["hass_user"].id)
        return jpeg_response(self, data, request.query.get("format") == "json")


TEST = vol.Schema(
    {
        vol.Required("kind"): vol.In(["snapshot", "push", "email"]),
        vol.Required("profile"): PROFILE,
        vol.Optional("target", default=""): text(255),
        vol.Optional("event_id", default=""): vol.Any("", RECORD_ID),
        vol.Optional("confirmed", default=False): bool,
    }
)


class EventTestView(BaseView):
    url = "/api/ha_cem/event_test"
    name = "api:ha_cem:event_test"

    @require_admin
    @errors
    async def post(self, request: web.Request) -> web.Response:
        data = TEST(await body(request))
        if not data["confirmed"]:
            raise RequestError("confirmation_required")
        runtime = self.runtime()
        profile = runtime.normalize_profile(data["profile"])
        if data["kind"] == "snapshot":
            runtime.check_capture(profile)
            primary = profile["primary_camera_id"]
            if not any(camera["ref"]["id"] == primary for camera in profile["cameras"]):
                raise RequestError("select_primary_camera", 422)
            key = runtime.events.enqueue(profile, [primary], [], test=True)
            return self.json({"schema_version": 1, "event_id": key})
        event = await runtime.events.test_notify(
            profile, data["kind"], data["target"], data["event_id"]
        )
        return self.json(
            {
                "schema_version": 1,
                "event_id": event["id"],
                "attempts": event["attempts"],
            }
        )


def pause_options(runtime: Runtime) -> list[dict]:
    records = runtime.repository.records("rules")
    profiles = [record["profile"] for record in records]
    choices = [{"scope": "global", "id": "", "label": "All notifications"}]
    choices.extend(
        {"scope": "profile", "id": rule["id"], "label": rule["profile"]["name"]}
        for rule in records
    )
    for scope in ("site", "group"):
        choices.extend(
            {"scope": scope, "id": key, "label": key}
            for key in sorted(
                {profile[scope] for profile in profiles if profile[scope]}
            )
        )
    selected = {
        "camera": {
            cam["ref"]["id"] for profile in profiles for cam in profile["cameras"]
        },
        "sensor": {
            trigger["ref"]["id"]
            for profile in profiles
            for trigger in profile["triggers"]["items"]
            if "ref" in trigger
        },
    }
    if any(selected.values()):
        rows = {row["id"]: row for row in snapshot(runtime.hass)["entities"]}
        for scope, ids in selected.items():
            choices.extend(
                {"scope": scope, "id": key, "label": rows[key]["name"]}
                for key in sorted(ids)
                if key in rows
            )
    return choices


async def apply_pause(runtime: Runtime, data: dict, actor: str) -> str:
    if not data["confirmed"]:
        raise RequestError("confirmation_required")
    if data["operation"] in {"pause", "disable"}:
        options = {(row["scope"], row["id"]) for row in pause_options(runtime)}
        if (data["scope"], data["scope_id"]) not in options:
            raise RequestError("invalid_pause_scope", 422)
    elif not data.get("id") or not UUID.fullmatch(data["id"]):
        raise RequestError("pause_id_required")
    return await runtime.events.pauses.change(data, actor)


class PauseView(BaseView):
    url = "/api/ha_cem/pauses"
    name = "api:ha_cem:pauses"

    @require_admin
    @errors
    async def get(self, request: web.Request) -> web.Response:
        runtime = self.runtime()
        return self.json(
            {
                "schema_version": 1,
                "now": utc_now(),
                "options": pause_options(runtime),
                "pauses": await runtime.events.pauses.active(),
            }
        )

    @require_admin
    @errors
    async def post(self, request: web.Request) -> web.Response:
        key = await apply_pause(
            self.runtime(), PAUSE_CHANGE(await body(request)), request["hass_user"].id
        )
        return self.json({"schema_version": 1, "id": key})


API_VIEWS = (
    FoundationStatusView,
    DiscoveryView,
    DraftsView,
    DraftView,
    ValidationView,
    SettingsView,
    SimulationView,
    RulesView,
    LibraryView,
    EventListView,
    EventChoicesView,
    ExactEventView,
    CameraPreviewView,
    FrameView,
    ArchiveView,
    HealthView,
    ArchiveVerifyView,
    CleanupView,
    LegacyView,
    LegacyFrameView,
    EventTestView,
    PauseView,
)


@callback
def async_register_api(hass: HomeAssistant, state: IntegrationState) -> None:
    for view in API_VIEWS:
        hass.http.register_view(view(state))
    for service, operation in (
        ("pause_notifications", "pause"),
        ("resume_notifications", "resume"),
        ("extend_pause", "extend"),
        ("get_active_pauses", "list"),
    ):
        hass.services.async_register(
            DOMAIN,
            service,
            _pause_action(hass, state, operation),
            supports_response=SupportsResponse.ONLY
            if operation == "list"
            else SupportsResponse.NONE,
        )


def _pause_action(hass: HomeAssistant, state: IntegrationState, operation: str):
    async def handle(call: ServiceCall):
        actor_id = call.context.user_id
        user = await hass.auth.async_get_user(actor_id) if actor_id else None
        if not user or not user.is_admin:
            raise Unauthorized
        if app := state.app:
            if operation == "list" and call.data:
                raise HomeAssistantError("No inputs are required")
            method = "GET"
            options = {}
            try:
                if operation != "list":
                    data = PAUSE_CHANGE({**call.data, "operation": operation})
                    if data["channel"] == "capture":
                        raise RequestError("capture_pause_requires_panel")
                    method, options = "POST", {"json": data}
                status, _, payload = await app.request(
                    method, "/api/ha_cem/pauses", actor=actor_id, **options
                )
                if status != 200:
                    raise RequestError("app_pause_failed")
                return (
                    {"pauses": json.loads(payload)["pauses"]}
                    if operation == "list"
                    else None
                )
            except (vol.Invalid, RequestError, TimeoutError, ValueError, KeyError):
                raise HomeAssistantError(
                    "The Camera Event Manager App could not apply the pause action"
                ) from None
        runtime = state.runtime
        if not runtime or not runtime.active:
            raise HomeAssistantError("Camera Event Manager is not loaded")
        if operation == "list":
            if call.data:
                raise HomeAssistantError("No inputs are required")
            return {"pauses": await runtime.events.pauses.active()}
        try:
            data = PAUSE_CHANGE({**call.data, "operation": operation})
            if data["channel"] == "capture":
                raise RequestError("capture_pause_requires_panel")
            await apply_pause(runtime, data, actor_id)
        except (vol.Invalid, RequestError):
            raise HomeAssistantError(
                "Invalid pause scope, revision or confirmation"
            ) from None
        return None

    return handle
