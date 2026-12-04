"""Synthetic Core registries, device fixtures and notification sinks."""

from datetime import UTC, datetime, timedelta
from pathlib import Path
from uuid import uuid4

from homeassistant.components.http import HomeAssistantView, require_admin
from homeassistant.core import callback
from homeassistant.exceptions import ConfigEntryError
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import label_registry as lr


@callback
def set_health_fixture(hass, scenario: str) -> None:
    hass.states.async_set(
        "binary_sensor.example_m5_hub",
        {"healthy": "on", "outage": "off"}.get(scenario, "unknown"),
        {"friendly_name": "Synthetic M5 Hub"},
    )
    hass.states.async_set(
        "binary_sensor.example_m5_sleep",
        "on",
        {"friendly_name": "Synthetic M5 Sleep"},
    )
    hass.states.async_set(
        "sensor.example_m5_battery",
        "25",
        {"friendly_name": "Synthetic M5 Battery", "unit_of_measurement": "%"},
    )


@callback
def seed(hass, entry, *, native_camera: bool = False):
    area = ar.async_get(hass).async_get_or_create("Synthetic Yard")
    label_registry = lr.async_get(hass)
    label = label_registry.async_get_label_by_name(
        "Synthetic Security"
    ) or label_registry.async_create("Synthetic Security")
    devices = dr.async_get(hass)
    hub = devices.async_get_or_create(
        config_entry_id=entry.entry_id,
        identifiers={("ha_cem_fixture", "hub")},
        name="Synthetic NVR",
        manufacturer="Synthetic",
        model="Test NVR",
    )
    camera_device = devices.async_get_or_create(
        config_entry_id=entry.entry_id,
        identifiers={("ha_cem_fixture", "camera")},
        name="Synthetic Gate",
        manufacturer="Synthetic",
        model="Test Camera",
        via_device_id=hub.id,
    )
    other = devices.async_get_or_create(
        config_entry_id=entry.entry_id,
        identifiers={("ha_cem_fixture", "other")},
        name="Synthetic External Sensor",
    )
    for device in (hub, camera_device, other):
        devices.async_update_device(device.id, area_id=area.id, labels={label.label_id})
    registry = er.async_get(hass)
    rows = {}
    definitions = [
        ("camera", "gate", camera_device),
        ("camera", "gate_substream", camera_device),
        ("camera", "yard", hub),
    ]
    definitions += [
        (domain, f"gate_{domain}", camera_device)
        for domain in (
            "binary_sensor",
            "sensor",
            "event",
            "image",
            "switch",
            "button",
            "select",
            "number",
            "light",
            "siren",
            "update",
        )
    ]
    definitions += [
        ("binary_sensor", "external_door", other),
        ("script", "snapshot_fixture", other),
    ]
    for domain, key, device in definitions:
        row = registry.async_get_or_create(
            domain,
            "ha_cem_fixture",
            key,
            config_entry=entry,
            device_id=device.id,
            suggested_object_id=f"example_{key}",
            original_name=f"Synthetic {key.replace('_', ' ').title()}",
        )
        attributes = {
            "friendly_name": f"Synthetic {key.replace('_', ' ').title()}",
            "supported_features": 0,
        }
        if domain == "camera" and native_camera:
            row = registry.async_update_entity(
                row.entity_id, name=attributes["friendly_name"]
            )
        if domain == "camera":
            attributes.update(
                {
                    "access_token": "synthetic-private-value",
                    "entity_picture": (
                        "/api/camera_proxy/example?token=synthetic-private-value"
                    ),
                }
            )
        if domain != "camera" or not native_camera:
            hass.states.async_set(
                row.entity_id,
                "idle"
                if domain == "camera"
                else "false"
                if domain == "sensor"
                else "off",
                attributes,
            )
        rows[key] = row
    disabled = registry.async_get_or_create(
        "sensor",
        "ha_cem_fixture",
        "disabled",
        config_entry=entry,
        device_id=camera_device.id,
        suggested_object_id="example_disabled",
        disabled_by=er.RegistryEntryDisabler.USER,
        original_name="Synthetic Disabled",
    )
    rows["disabled"] = disabled
    unavailable = registry.async_get_or_create(
        "camera",
        "ha_cem_fixture",
        "unavailable",
        config_entry=entry,
        suggested_object_id="example_unavailable",
        original_name="Synthetic Unavailable",
    )
    hass.states.async_set(unavailable.entity_id, "unavailable")
    rows["unavailable"] = unavailable
    hass.states.async_set(
        "camera.example_state_only",
        "idle",
        {"friendly_name": "Synthetic State-only Camera"},
    )
    counters = {"service_calls": 0}

    @callback
    def no_dispatch(call):
        counters["service_calls"] += 1
        raise AssertionError(
            "M1 must never dispatch a notification or camera/script action"
        )

    for domain, action in (
        ("notify", "mobile_app_example_fixture_phone"),
        ("notify", "example_fixture_email"),
    ):
        if hass.services.has_service(domain, action):
            raise ConfigEntryError("Synthetic action collision")
        hass.services.async_register(domain, action, no_dispatch)
    hass.data["ha_cem_fixture"] = {
        "rows": rows,
        "device": camera_device,
        "hub": hub,
        "area": area,
        "label": label,
        "counters": counters,
    }
    return hass.data["ha_cem_fixture"]


async def seed_archive(hass, row):
    """Create indexed JPEGs and read-only legacy samples for the browser test."""
    from .camera import jpeg

    runtime = hass.data["ha_cem"].runtime
    store = runtime.events.store
    camera = f"registry:{row.id}"
    now = datetime.now(UTC)
    sample = await hass.async_add_executor_job(jpeg, 42)
    keys = {}
    for kind, days in (("Old", 45), ("Protected", 46), ("Recent", 1)):
        stamp = (now - timedelta(days=days)).isoformat()
        key = uuid4().hex
        keys[kind.lower()] = key
        event = {
            "id": key,
            "created_at": stamp,
            "rule_id": "",
            "name": "Synthetic M4 Archive",
            "site": "Synthetic M4 Site",
            "label": f"Synthetic M4 {kind}",
            "test": True,
            "primary_camera_id": camera,
            "image_policy": "last_valid",
            "cameras": [
                {
                    "id": camera,
                    "name": "Synthetic Yard",
                    "requested": 1,
                    "live_entity": row.entity_id,
                    "errors": [],
                }
            ],
        }
        await store.begin(event)
        await store.save_frame(
            {
                "id": uuid4().hex,
                "event_id": key,
                "camera_id": camera,
                "sequence": 1,
                "captured_at": stamp,
                "adapter": "native",
            },
            sample,
        )
        await store.finish(event, "completed")
        if kind == "Protected":
            await store.annotate(key, {"revision": 0, "protected": True})

    root = Path(hass.config.path("m4-synthetic-legacy"))

    def samples():
        if root.resolve() != root:
            raise ValueError("Fixture media must be inside the disposable config")
        root.mkdir(exist_ok=True)
        for suffix in ("01", "03"):
            path = root / f"CAM16_20251114_140500_{suffix}.jpg"
            try:
                with path.open("xb") as file:
                    file.write(sample)
            except FileExistsError:
                pass

    await hass.async_add_executor_job(samples)
    hass.config.media_dirs["local"] = str(root)
    return keys


class FixtureStatus(HomeAssistantView):
    url = "/api/ha_cem_fixture/status"
    name = "api:ha_cem_fixture:status"

    @require_admin
    async def get(self, request):
        state = self.hass.data["ha_cem_fixture"]
        return self.json(
            {
                "service_calls": state["counters"]["service_calls"],
                "capture_calls": state.get("capture_calls", {}),
                "push_calls": state.get("push_calls", []),
            }
        )

    @require_admin
    async def post(self, request):
        payload = await request.json()
        data = self.hass.data["ha_cem_fixture"]
        if payload == {"operation": "rename_gate"}:
            old = data["rows"]["gate"]
            if old.entity_id == "camera.example_renamed_gate":
                return self.json({"service_calls": data["counters"]["service_calls"]})
            state = self.hass.states.get(old.entity_id)
            updated = er.async_get(self.hass).async_update_entity(
                old.entity_id, new_entity_id="camera.example_renamed_gate"
            )
            if state:
                self.hass.states.async_remove(old.entity_id)
                self.hass.states.async_set(
                    updated.entity_id, state.state, state.attributes
                )
            data["rows"]["gate"] = updated
        elif payload == {"operation": "toggle_line"}:
            row = data["rows"]["gate_sensor"]
            state = self.hass.states.get(row.entity_id)
            self.hass.states.async_set(
                row.entity_id,
                "true" if state.state == "false" else "false",
                state.attributes,
            )
        elif payload == {"operation": "emit_rule_signal"}:
            self.hass.bus.async_fire("example_m2_signal", {"fixture": True})
        elif payload == {"operation": "emit_m3_detection"}:
            self.hass.bus.async_fire("example_m3_detection", {"fixture": True})
        elif payload == {"operation": "seed_m4_archive"}:
            if self.hass.config.location_name != "HA-CEM Disposable M0":
                return self.json({"error": "Disposable HA required"}, status_code=403)
            return self.json(await seed_archive(self.hass, data["rows"]["yard"]))
        elif payload in (
            {"operation": "m5_health", "scenario": "healthy"},
            {"operation": "m5_health", "scenario": "outage"},
        ):
            if self.hass.config.location_name != "HA-CEM Disposable M0":
                return self.json({"error": "Disposable HA required"}, status_code=403)
            set_health_fixture(self.hass, payload["scenario"])
        elif payload == {"operation": "setup_m3_smtp"}:
            if self.hass.config.location_name != "HA-CEM Disposable M0":
                return self.json({"error": "Disposable HA required"}, status_code=403)
            if not any(
                item.title == "HA-CEM Synthetic TLS"
                for item in self.hass.config_entries.async_entries("smtp")
            ):
                flow = await self.hass.config_entries.flow.async_init(
                    "smtp",
                    context={"source": "import"},
                    data={
                        "name": "HA-CEM Synthetic TLS",
                        "sender": "fixture@example.invalid",
                        "recipient": ["sink@example.invalid"],
                        "server": "127.0.0.1",
                        "port": 2525,
                        "encryption": "tls",
                        "verify_ssl": True,
                        "timeout": 5,
                    },
                )
                if flow["type"] != "create_entry":
                    return self.json(
                        {
                            "error": "Synthetic TLS setup failed",
                            "reason": flow.get("reason", "unknown"),
                        },
                        status_code=422,
                    )
        else:
            return self.json(
                {"error": "unsupported synthetic operation"}, status_code=400
            )
        return self.json({"service_calls": data["counters"]["service_calls"]})


async def async_setup_entry(hass, entry):
    if hass.config.location_name != "HA-CEM Disposable M0":
        raise ConfigEntryError(
            "This fixture is restricted to the named disposable instance"
        )
    state = seed(hass, entry, native_camera=True)
    set_health_fixture(hass, "unknown")
    state["capture_calls"] = {}
    state["push_calls"] = []

    @callback
    def push(call):
        state["push_calls"] = [*state["push_calls"][-39:], dict(call.data)]

    async def script(call):
        from .camera import jpeg

        target = Path(call.data["filename"])
        parent = Path(
            hass.config.path(".storage", "ha_cem_events", "camera_events", "ha_cem")
        )
        if not target.is_relative_to(parent) or not target.name.endswith(".script.jpg"):
            raise ValueError("Only fixture-owned output is allowed")
        counts = state["capture_calls"]
        counts["script"] = counts.get("script", 0) + 1

        def write():
            if target.resolve() != target:
                raise ValueError("Fixture target cannot be a symlink")
            target.write_bytes(jpeg(counts["script"] + 170))

        await hass.async_add_executor_job(write)

    hass.services.async_register("notify", "mobile_app_example_m3_sink", push)
    hass.services.async_register("script", "example_snapshot_fixture", script)
    await hass.config_entries.async_forward_entry_setups(entry, ["camera"])
    view = FixtureStatus()
    view.hass = hass
    hass.http.register_view(view)
    return True
