"""Passive metadata only: never request images, streams or vendor accounts."""

import math
import re
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import label_registry as lr

from .const import APP_GATEWAY

SENSITIVE = re.compile(
    r"token|password|secret|credential|authorization|cookie|api.?key|url|uri|"
    r"entity_picture|image|webhook|email|address",
    re.IGNORECASE,
)
CONTROL_DOMAINS = {
    "switch",
    "button",
    "select",
    "number",
    "light",
    "siren",
    "lock",
    "cover",
    "script",
    "scene",
}


def safe(value: Any, depth: int = 0) -> Any:
    """Redact secret-bearing fields and bound arbitrary entity attributes."""
    if depth > 4:
        return "[limited]"
    if isinstance(value, dict):
        result = {
            str(key)[:120]: "[redacted]"
            if SENSITIVE.search(str(key))
            else safe(item, depth + 1)
            for key, item in list(value.items())[:64]
        }
        if len(value) > 64:
            result["_limited"] = True
        return result
    if isinstance(value, (tuple, list, set)):
        return [safe(item, depth + 1) for item in list(value)[:32]]
    if isinstance(value, str):
        if (
            "://" in value
            or "Bearer " in value
            or re.search(r"eyJ[\w-]{15,}\.[\w-]+\.", value)
        ):
            return "[redacted]"
        return value[:512]
    if isinstance(value, float) and not math.isfinite(value):
        return "[invalid number]"
    if value is None or isinstance(value, (int, float, bool)):
        return value
    return "[unsupported attribute]"


def _value(value: Any) -> str:
    return str(getattr(value, "value", value)) if value is not None else ""


def snapshot(hass: HomeAssistant) -> dict[str, Any]:
    if gateway := hass.data.get(APP_GATEWAY):
        return gateway.snapshot()
    return native_snapshot(hass)


def native_snapshot(hass: HomeAssistant) -> dict[str, Any]:
    """Join all registry entries and state-only entities without domain filters."""
    entities = er.async_get(hass)
    devices = dr.async_get(hass)
    entries = {
        entry.entry_id: entry.domain for entry in hass.config_entries.async_entries()
    }
    services = hass.services.async_services()
    device_rows = [
        {
            "id": device.id,
            "name": safe(device.name_by_user or device.name or "Unnamed device"),
            "manufacturer": safe(device.manufacturer or ""),
            "model": safe(device.model or ""),
            "area_id": device.area_id or "",
            "labels": sorted(device.labels),
            "via_device_id": device.via_device_id or "",
            "config_entries": [device.config_entry_id],
            "integrations": [entries[device.config_entry_id]]
            if device.config_entry_id in entries
            else [],
            "disabled": _value(device.disabled_by),
        }
        for device in devices.devices
    ]
    return catalog_from_registry(
        entities.entities.values(),
        hass.states.async_all(),
        device_rows,
        entries,
        services,
        [
            {"id": area.id, "name": safe(area.name)}
            for area in ar.async_get(hass).areas.values()
        ],
        [
            {"id": label.label_id, "name": safe(label.name)}
            for label in lr.async_get(hass).labels.values()
        ],
    )


def catalog_from_registry(
    registry, state_rows, device_rows, entries, services, areas, labels
):
    """Normalize the same records for Core and for its WebSocket client."""
    device_map = {device["id"]: device for device in device_rows}
    states = {state.entity_id: state for state in state_rows}
    registered = {entry.entity_id: entry for entry in registry}
    rows = []
    for entity_id in sorted(set(registered) | set(states)):
        entry = registered.get(entity_id)
        state = states.get(entity_id)
        device = device_map.get(entry.device_id) if entry else None
        domain = entity_id.split(".", 1)[0]
        flags = []
        if entry and entry.disabled_by:
            flags.append("disabled")
        if state is None:
            flags.append("registry_only")
        elif state.state in {"unknown", "unavailable"}:
            flags.append(state.state)
        if entry and (
            (entry.device_id and not device)
            or (entry.config_entry_id and entry.config_entry_id not in entries)
        ):
            flags.append("orphaned")
        if not entry:
            flags.append("state_only")
        attributes = dict(state.attributes) if state else {}
        features = (
            entry.supported_features if entry else attributes.get("supported_features")
        )
        row = {
            "id": f"registry:{entry.id}" if entry else f"state:{entity_id}",
            "entity_id": entity_id,
            "name": safe(
                (entry.name if entry else None)
                or attributes.get("friendly_name")
                or (entry.original_name if entry else None)
                or entity_id
            ),
            "domain": domain,
            "device_id": entry.device_id or "" if entry else "",
            "config_entry_id": entry.config_entry_id or "" if entry else "",
            "integration": entries.get(entry.config_entry_id, entry.platform)
            if entry
            else "unregistered",
            "platform": entry.platform if entry else "",
            "area_id": (entry.area_id if entry else None)
            or (device["area_id"] if device else ""),
            "labels": sorted(
                set(entry.labels if entry else [])
                | set(device["labels"] if device else [])
            ),
            "category": _value(entry.entity_category) if entry else "",
            "disabled": _value(entry.disabled_by) if entry else "",
            "hidden": _value(entry.hidden_by) if entry else "",
            "state": (
                "[redacted]" if SENSITIVE.search(entity_id) else safe(state.state)
            )
            if state
            else None,
            "attributes": safe(attributes),
            "flags": flags,
            "supported_features": int(features) if isinstance(features, int) else 0,
            "last_updated": state.last_updated.isoformat() if state else None,
            "actionable": domain in CONTROL_DOMAINS,
            "actions": sorted(
                f"{domain}.{action}" for action in services.get(domain, {})
            ),
            "capabilities": {
                "status": "discovered" if state and not flags else "unknown",
                "snapshot_action_registered": domain == "camera"
                and "snapshot" in services.get("camera", {}),
                "capture_runtime": "explicit_power_and_adapter_required",
                "platform_verified": False,
                "may_wake": "unknown",
            },
        }
        rows.append(row)
    destinations = []
    for action in sorted(services.get("notify", {})):
        if action == "send_message":
            continue
        destinations.append(
            {
                "id": f"action:notify.{action}",
                "name": f"notify.{action}",
                "kind": "mobile_app_action"
                if action.startswith("mobile_app_")
                else "notify_action",
                "usable": True,
                "platform": "unknown",
                "delivery": "unverified",
                "attachments": "unverified",
            }
        )
    for action in sorted(services.get("smtp", {})):
        destinations.append(
            {
                "id": f"action:smtp.{action}",
                "name": f"smtp.{action}",
                "kind": "email_action",
                "usable": True,
                "platform": "unknown",
                "delivery": "unverified",
                "attachments": "unverified",
            }
        )
    for row in rows:
        if row["domain"] == "notify":
            destinations.append(
                {
                    "id": row["id"],
                    "name": row["name"],
                    "kind": "email_entity"
                    if row["integration"] == "smtp"
                    else "notify_entity",
                    "usable": bool(
                        "send_message" in services.get("notify", {})
                        and row["state"] not in {None, "unknown", "unavailable"}
                        and not row["disabled"]
                    ),
                    "platform": "unknown",
                    "delivery": "unverified",
                    "attachments": "unverified",
                }
            )
    return {
        "entities": rows,
        "devices": device_rows,
        "mobile_devices": [
            device for device in device_rows if "mobile_app" in device["integrations"]
        ],
        "recipients": destinations,
        "areas": areas,
        "labels": labels,
    }
