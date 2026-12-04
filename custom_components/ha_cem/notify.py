"""CAM16 payloads and validated Home Assistant notification dispatch."""

import asyncio
from collections.abc import Callable
from datetime import UTC, datetime
from hashlib import sha256
from html import escape
from pathlib import Path
from secrets import token_urlsafe
from zoneinfo import ZoneInfo

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.network import NoURLAvailableError, get_url

from .const import APP_GATEWAY
from .event_store import EventStore
from .pauses import Pauses, eligible_cameras, utc_now
from .repository import RequestError
from .schedule import inside


def frame_url(event: dict, frame: dict) -> str:
    return f"/api/ha_cem/events/{event['id']}/frames/{frame['id']}"


def select_frame(event: dict, frames: list[dict]) -> dict | None:
    primary = [
        frame for frame in frames if frame["camera_id"] == event["primary_camera_id"]
    ]
    choices = primary or frames
    if not choices:
        return None
    return choices[0 if event["image_policy"] == "first_valid" else -1]


def render_message(
    event: dict,
    config: dict,
    cameras: list[dict],
    frames: list[dict],
    zone: str,
    progressing: bool,
) -> tuple[str, str]:
    name = cameras[0]["name"] if len(cameras) == 1 else event["name"]
    local = datetime.fromisoformat(event["created_at"]).astimezone(ZoneInfo(zone))
    substitutions = {
        "camera_name": name,
        "event_name": event["label"],
        "site": event["site"],
        "actual_saved_count": str(len(frames)),
        "local_time": local.strftime("%d-%m-%Y %H:%M:%S"),
    }

    def fill(template: str) -> str:
        for key, value in substitutions.items():
            template = template.replace("{" + key + "}", value)
        return template

    title = " ".join(fill(config["title"]).split())[:255]
    message = fill(config["message"])[:2000]
    if " | " not in message:
        # A plain notification must never equal a Companion command keyword.
        message += f" | {substitutions['local_time']}"
    if len(cameras) > 1:
        count = len({frame["camera_id"] for frame in frames})
        message += f" | {count}/{len(cameras)} cameras captured"
    requested = sum(camera["requested"] for camera in cameras)
    if progressing:
        message += " | Capture in progress"
    elif not frames:
        message += " | No verified snapshot available"
    elif len(frames) < requested:
        message += f" | Partial capture: {requested - len(frames)} missing"
    if event["test"]:
        title = f"Test: {title}"
    return title, message


def android_payload(
    event: dict,
    config: dict,
    cameras: list[dict],
    frames: list[dict],
    *,
    panel_path: str = "/ha-cem",
    background_image: bool = True,
) -> dict:
    preview = select_frame(event, frames)
    snapshot = f"{panel_path}/event/{event['id']}"
    if preview:
        snapshot += f"?frame={preview['id']}"
    primary = next(
        (cam for cam in cameras if cam["id"] == event["primary_camera_id"]), cameras[0]
    )
    archive = f"{panel_path}/events"
    if event["rule_id"]:
        archive += f"/{event['rule_id']}"
    if config["tag_mode"] == "camera":
        identity = (
            event["rule_id"] + "|" + "|".join(sorted(cam["id"] for cam in cameras))
        )
        tag = f"ha-cem-camera-{sha256(identity.encode()).hexdigest()[:20]}"
    else:
        tag = f"ha-cem-{event['id']}"
        if config["delivery"] == "per_camera":
            tag += "-" + sha256(primary["id"].encode()).hexdigest()[:12]
    data = {
        "clickAction": snapshot,
        "tag": tag,
        "ttl": 0,
        "priority": "high",
        "channel": "Security",
        "actions": [
            {"action": "URI", "title": "Snapshot", "uri": snapshot},
            {"action": "URI", "title": "Archive", "uri": archive},
            {
                "action": "URI",
                "title": "Live View",
                "uri": f"entityId:{primary['live_entity']}",
            },
        ],
    }
    if preview and background_image:
        data["image"] = frame_url(event, preview)
    return data


def native_target(
    hass: HomeAssistant, channel: str, recipient: str
) -> tuple[str, str, dict] | None:
    if recipient.startswith("registry:"):
        entry = er.async_get(hass).async_get(recipient.removeprefix("registry:"))
        if not entry or entry.domain != "notify" or entry.disabled_by:
            return None
        state = hass.states.get(entry.entity_id)
        if not state or state.state == "unavailable":
            return None
        if channel == "email":
            config = hass.config_entries.async_get_entry(entry.config_entry_id or "")
            if (
                not config
                or config.domain != "smtp"
                or config.data.get("encryption") not in {"tls", "starttls"}
                or config.data.get("verify_ssl", True) is not True
                or not hass.services.has_service("smtp", "send_message")
            ):
                return None
            return "smtp", "send_message", {"entity_id": entry.entity_id}
        config = hass.config_entries.async_get_entry(entry.config_entry_id or "")
        # SMTP must always take the explicit email path and TLS checks.
        if entry.platform == "smtp" or (config and config.domain == "smtp"):
            return None
        if hass.services.has_service("notify", "send_message"):
            return "notify", "send_message", {"entity_id": entry.entity_id}
        return None
    if channel != "push":
        return None
    service = recipient.removeprefix("action:").removeprefix("notify.")
    if (
        recipient.startswith(("action:notify.", "notify."))
        and service.startswith("mobile_app_")
        and hass.services.has_service("notify", service)
    ):
        return "notify", service, {}
    return None


def external_url(hass: HomeAssistant) -> str:
    try:
        return get_url(hass, allow_internal=False, require_ssl=True)
    except NoURLAvailableError:
        return ""


class Notifier:
    """Deliver to explicit, currently registered targets only."""

    def __init__(self, hass: HomeAssistant, store: EventStore, pauses: Pauses) -> None:
        self.hass, self.store, self.pauses = hass, store, pauses
        self.tokens: dict[str, tuple[float, Path]] = {}

    def take_attachment(self, token: str) -> Path | None:
        value = self.tokens.pop(token, None)
        return value[1] if value and value[0] > self.hass.loop.time() else None

    def target(self, channel: str, recipient: str) -> tuple[str, str, dict] | None:
        if gateway := self.hass.data.get(APP_GATEWAY):
            if getattr(gateway, "standalone", False):
                return gateway.notification_target(channel, recipient)
            targets = gateway.targets.get(channel, {})
            return targets.get(recipient) or targets.get(f"action:{recipient}")
        return native_target(self.hass, channel, recipient)

    def _email_link(self, relative: str) -> str:
        if gateway := self.hass.data.get(APP_GATEWAY):
            if getattr(gateway, "standalone", False):
                relative = gateway.panel_path + relative.removeprefix("/ha-cem")
            return gateway.external_url + relative
        return external_url(self.hass) + relative

    async def _email(
        self,
        event: dict,
        config: dict,
        frames: list[dict],
        subject: str,
        message: str,
        tokens: list[str],
    ) -> dict:
        link = self._email_link(f"/ha-cem/event/{event['id']}")
        archive_path = "/ha-cem/events" + (
            f"/{event['rule_id']}" if event["rule_id"] else ""
        )
        archive = self._email_link(archive_path)
        live = self._email_link(f"/ha-cem/event/{event['id']}?live=1")
        if event["site"]:
            message += f"\nSite: {event['site']}"
        message += f"\nView Event: {link}\nArchive: {archive}\nLive View: {live}"
        attachment_mode = config["email_attachments"]
        choices = frames if attachment_mode in {"all", "inline"} else []
        if attachment_mode == "last" and (preview := select_frame(event, frames)):
            choices = [preview]
        # Approximate MIME transfer overhead, reserve room for headers and text.
        remaining = config["email_limit_mb"] * 1024**2 - 8192
        attachments = []
        html_images = []
        for frame in choices:
            estimate = (frame["bytes"] * 14 // 10) + 1024
            if estimate > remaining:
                continue
            try:
                await self.store.read_frame(event["id"], frame["id"])
                path = await self.hass.async_add_executor_job(
                    self.store.path, event["id"], frame["id"]
                )
            except RequestError:
                continue
            remaining -= estimate
            token = token_urlsafe(24)
            tokens.append(token)
            self.tokens[token] = (self.hass.loop.time() + 90, path)
            attachment = {
                "media_source": {
                    "media_content_id": f"media-source://ha_cem/{token}",
                    "media_content_type": "image/jpeg",
                },
                "filename": f"{frame['id']}.jpg",
            }
            if attachment_mode == "inline":
                attachment["content_id"] = frame["id"]
                html_images.append(
                    f'<img src="cid:{frame["id"]}" alt="Event snapshot">'
                )
            attachments.append(attachment)
        if len(attachments) < len(choices):
            message += (
                "\nSome attachments were unavailable or exceeded the size limit. "
                "Open the event for saved frames."
            )
        output = {"title": subject, "message": message}
        if attachments:
            output["attachments"] = attachments
        if html_images:
            output["html"] = (
                f"<p>{escape(message).replace(chr(10), '<br>')}</p>"
                + "".join(html_images)
            )
        return output

    async def send(
        self,
        event: dict,
        config: dict,
        *,
        progression: bool = False,
        override: tuple[str, str] | None = None,
        still_enabled: Callable[[], bool] = lambda: True,
    ) -> None:
        if override:
            targets = [override]
        else:
            targets = []
            if config["mode"] in {"push", "both"}:
                targets.extend(
                    ("push", target.removeprefix("action:"))
                    for target in config["recipients"] + config["manual_targets"]
                )
            if config["mode"] in {"email", "both"} and not progression:
                targets.extend(
                    ("email", target) for target in config["email_recipients"]
                )
        for channel, recipient in dict.fromkeys(targets):
            groups = (
                [[camera] for camera in event["cameras"]]
                if config["delivery"] == "per_camera"
                else [event["cameras"]]
            )
            for group in groups:
                await self._send_one(
                    event,
                    config,
                    channel,
                    recipient,
                    group,
                    progression,
                    still_enabled,
                    respect_quiet=override is None,
                )

    async def _send_one(
        self,
        event,
        config,
        channel,
        recipient,
        group,
        progression,
        still_enabled,
        *,
        respect_quiet: bool,
    ) -> None:
        exempt = {key.removeprefix("action:") for key in config["quiet_exempt"]}
        if (
            respect_quiet
            and recipient.removeprefix("action:") not in exempt
            and inside(config["quiet"], datetime.now(UTC), self.hass.config.time_zone)
        ):
            await self.store.attempt(
                event["id"], utc_now(), channel, recipient, "quiet_hours"
            )
            return
        active = eligible_cameras(event, await self.pauses.active(), channel)
        cameras = [camera for camera in group if camera["id"] in active]
        if not cameras:
            await self.store.attempt(
                event["id"], utc_now(), channel, recipient, "suppressed"
            )
            return
        selected = {camera["id"] for camera in cameras}
        frames = [frame for frame in event["frames"] if frame["camera_id"] in selected]
        target = self.target(channel, recipient)
        if not target:
            await self.store.attempt(
                event["id"], utc_now(), channel, recipient, "unsupported_target"
            )
            return
        subject, message = render_message(
            event, config, cameras, frames, self.hass.config.time_zone, progression
        )
        domain, service, service_data = target
        tokens: list[str] = []
        try:
            if channel == "email":
                service_data.update(
                    await self._email(event, config, frames, subject, message, tokens)
                )
            else:
                service_data.update(title=subject, message=message)
                gateway = self.hass.data.get(APP_GATEWAY)
                standalone = getattr(gateway, "standalone", False)
                panel_path = gateway.panel_path if standalone else "/ha-cem"
                known_android = any(
                    mapping["destination_id"].removeprefix("action:")
                    == recipient.removeprefix("action:")
                    and mapping["platform"] == "android"
                    for mapping in config["mappings"]
                )
                if service.startswith("mobile_app_") and known_android:
                    service_data["data"] = android_payload(
                        event,
                        config,
                        cameras,
                        frames,
                        panel_path=panel_path,
                        background_image=not standalone,
                    )
                else:
                    service_data["message"] += (
                        f"\nEvent: {panel_path}/event/{event['id']}"
                    )
            attempt = await self.store.attempt(
                event["id"], utc_now(), channel, recipient, "submitting"
            )
            latest = eligible_cameras(event, await self.pauses.active(), channel)
            if not selected <= latest or not still_enabled():
                await self.store.attempt_done(attempt, "suppressed")
                remaining = [camera for camera in cameras if camera["id"] in latest]
                if remaining and len(remaining) < len(cameras) and still_enabled():
                    await self._send_one(
                        event,
                        config,
                        channel,
                        recipient,
                        remaining,
                        progression,
                        still_enabled,
                        respect_quiet=respect_quiet,
                    )
                return
            try:
                async with asyncio.timeout(25):
                    if gateway := self.hass.data.get(APP_GATEWAY):
                        await gateway.notify(channel, recipient, service_data)
                    else:
                        await self.hass.services.async_call(
                            domain, service, service_data, blocking=True
                        )
            except TimeoutError:
                await self.store.attempt_done(attempt, "submission_unknown")
            except Exception:
                await self.store.attempt_done(attempt, "failed")
            else:
                await self.store.attempt_done(attempt, "submitted")
        finally:
            for token in tokens:
                self.tokens.pop(token, None)
