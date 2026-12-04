"""M5 Core fixtures for passive health, persistent budgets and quiet hours."""

from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch
from uuid import uuid4

import pytest
from homeassistant.core import CoreState, State, callback

from custom_components.ha_cem.const import DOMAIN
from custom_components.ha_cem.health import reading
from custom_components.ha_cem.health_db import battery_level
from custom_components.ha_cem.repository import RequestError
from custom_components.ha_cem.schedule import inside
from custom_components.ha_cem.schema import PROFILE
from tests.fixtures.ha_cem_fixture.camera import jpeg
from tests.ha.test_m1 import reference, start
from tests.ha.test_m3 import create_rule, finish_jobs, get_event, profile_for

HOST = "binary_sensor.example_m5_hub"
SLEEP = "binary_sensor.example_m5_sleep"
BATTERY = "sensor.example_m5_battery"
ALERT = "mobile_app_example_m5_health"


def ref(entity):
    return {"id": f"state:{entity}", "entity_id": entity}


def sink(hass, name):
    messages = []

    @callback
    def receive(call):
        messages.append(dict(call.data))

    hass.services.async_register("notify", name, receive)
    return messages


def tick(hass):
    return hass.data[DOMAIN].runtime.health


async def sample(health):
    if health.timer:
        health.timer.cancel()
        health.timer = None
    await health.refresh()
    return await health.status("")


async def age_outage(health):
    cutoff = (datetime.now(UTC) - timedelta(minutes=3)).timestamp()
    await health.store.run(
        lambda conn: conn.execute(
            "UPDATE health_track SET bad_since=? WHERE bad_since IS NOT NULL", (cutoff,)
        ).close()
    )


@pytest.mark.parametrize("sensor_state", ["unknown", "unavailable", "anything"])
def test_stale_and_unsupported_telemetry(sensor_state):
    now = datetime.now(UTC)
    bad = State(BATTERY, sensor_state)
    stale = State(
        BATTERY,
        "23",
        {"unit_of_measurement": "%"},
        last_reported=now - timedelta(days=2),
    )
    assert reading(bad, now, 86400, "battery") is None
    assert reading(stale, now, 86400, "battery")["stale"] is True
    assert (
        reading(State(BATTERY, "5", {"unit_of_measurement": "V"}), now, 60, "battery")
        is None
    )


def test_battery_hysteresis():
    def level(value, prior, *, stale=False):
        return battery_level(
            {"value": value, "warning": 30, "critical": 15, "stale": stale}, prior
        )

    assert level(15, "normal") == "critical"
    assert level(19, "critical") == "critical"
    assert level(20, "critical") == "warning"
    assert level(34, "warning") == "warning"
    assert level(35, "warning") == "normal"
    assert level(50, "critical", stale=True) == "critical"


async def test_health_outage_sleep_and_recovery_persist(
    hass,
    hass_client,
    hass_read_only_access_token,
):
    entry, data = await start(hass)
    hass.state = CoreState.running
    client = await hass_client()
    reader = await hass_client(hass_read_only_access_token)
    messages = sink(hass, ALERT)
    hass.states.async_set(HOST, "on")
    hass.states.async_set(SLEEP, "on")
    hass.states.async_set(BATTERY, "25", {"unit_of_measurement": "%"})
    profile = profile_for(data)
    yard = reference(data["rows"]["yard"])
    profile["cameras"].append(
        {
            "ref": yard,
            "capture": yard,
            "live": yard,
            "power": "solar",
            "power_status": {"sleep": [ref(SLEEP)], "battery": [ref(BATTERY)]},
        }
    )
    profile["site"] = "Synthetic M5 Site"
    profile["health"] = {
        "enabled": True,
        "alerts": True,
        "offline_seconds": 30,
        "hosts": [ref(HOST)],
        "recipients": [f"action:notify.{ALERT}"],
    }
    key = await create_rule(client, profile, "operate")
    health = tick(hass)
    health.started_at = datetime.now(UTC) - timedelta(minutes=3)
    camera = data["rows"]["gate"].entity_id
    empty_get = AsyncMock(side_effect=AssertionError("Passive health must not capture"))
    with patch("custom_components.ha_cem.capture.async_get_image", empty_get):
        assert (await reader.get("/api/ha_cem/health")).status in {401, 403}
        assert (
            await client.post(
                "/api/ha_cem/health",
                json={
                    "rule_id": key,
                    "recipient": f"action:notify.{ALERT}",
                    "confirmed": False,
                },
            )
        ).status == 400
        assert (
            await client.post(
                "/api/ha_cem/health",
                json={
                    "rule_id": key,
                    "recipient": f"action:notify.{ALERT}",
                    "confirmed": True,
                },
            )
        ).status == 200
        assert len(messages) == 1
        hass.states.async_set(camera, "unavailable")
        status = await sample(health)
        assert {row["status"] for row in status["rows"]} == {
            "online",
            "sleeping",
            "degraded",
        }
        assert not status["incidents"]
        solar = next(row for row in status["rows"] if row["status"] == "sleeping")
        now = datetime.now(UTC).timestamp()
        await health.store.run(
            lambda conn: conn.executemany(
                "INSERT INTO health_battery VALUES(?,?,?)",
                (
                    (solar["key"], now - 7 * 3600, 40),
                    (solar["key"], now - 3 * 3600, 20),
                ),
            ).close()
        )
        telemetry = next(
            row for row in (await sample(health))["rows"] if row["key"] == solar["key"]
        )
        assert telemetry["battery_samples"] == 3
        assert (
            telemetry["battery_change_per_day"] < 0 < telemetry["battery_gain_per_day"]
        )
        await age_outage(health)
        status = await sample(health)
        assert len(messages) == 2 and "Offline" in messages[-1]["message"]
        assert len(status["incidents"]) == 1
        incident = status["incidents"][0]["id"]
        assert (await sample(health))["incidents"][0]["id"] == incident
        assert len(messages) == 2
        assert await hass.config_entries.async_reload(entry.entry_id)
        health = tick(hass)
        health.started_at = datetime.now(UTC) - timedelta(minutes=3)
        assert (await sample(health))["incidents"][0]["id"] == incident
        assert len(messages) == 2
        assert (
            await client.post(
                "/api/ha_cem/pauses",
                json={
                    "operation": "pause",
                    "scope": "global",
                    "channel": "both",
                    "minutes": 60,
                    "confirmed": True,
                },
            )
        ).status == 200
        hass.states.async_set(camera, "idle")
        status = await sample(health)
        assert status["incidents"][0]["recovered_at"]
        assert len(messages) == 3 and "Recovered" in messages[-1]["message"]
        assert (
            await client.post(
                "/api/ha_cem/pauses",
                json={
                    "operation": "pause",
                    "scope": "global",
                    "channel": "health",
                    "minutes": 60,
                    "confirmed": True,
                },
            )
        ).status == 200
        hass.states.async_set(HOST, "off")
        await sample(health)
        await age_outage(health)
        status = await sample(health)
        assert len(status["incidents"]) == 2 and len(messages) == 3
        assert next(row for row in status["rows"] if row["kind"] == "host")["muted"]
        assert (
            next(row for row in status["rows"] if row["name"] == "Synthetic Yard")[
                "status"
            ]
            == "sleeping"
        )
        assert not (await health.status("Other site"))["rows"]
    empty_get.assert_not_awaited()


async def test_capture_budget_is_shared_and_survives_reload(hass):
    entry, data = await start(hass)
    runtime = hass.data[DOMAIN].runtime
    profile = profile_for(data)
    profile["cameras"][0]["request_budget"] = 1
    normalized = PROFILE(profile)
    selection = normalized["cameras"][0]
    original = AsyncMock(return_value=SimpleNamespace(content=jpeg(19)))
    with patch("custom_components.ha_cem.capture.async_get_image", original):
        key = uuid4().hex
        assert await runtime.events.adapters.bytes(
            key, selection, normalized["capture"]
        ) == jpeg(19)
        assert await hass.config_entries.async_reload(entry.entry_id)
        runtime = hass.data[DOMAIN].runtime
        selection["request_budget"] = 10
        narrower = dict(selection, request_budget=1)
        runtime.events.adapters.configure(
            [
                {"mode": "operate", "profile": {"cameras": [selection]}},
                {"mode": "operate", "profile": {"cameras": [narrower]}},
            ]
        )
        with pytest.raises(RequestError, match="request_budget"):
            await runtime.events.adapters.bytes(key, selection, normalized["capture"])
    assert original.await_count == 1


async def test_quiet_hours_keep_capture_and_respect_per_recipient_policy(
    hass, hass_client
):
    _, data = await start(hass)
    hass.state = CoreState.running
    client = await hass_client()
    quieted = sink(hass, "mobile_app_example_m5_quiet")
    exempt = sink(hass, "mobile_app_example_m5_exempt")
    now = datetime.now(UTC)
    midnight = datetime(2026, 12, 4, 0, 0, tzinfo=UTC)
    assert inside({"start": "22:00", "end": "06:00"}, midnight, "UTC")
    assert not inside(
        {"start": "22:00", "end": "06:00"}, midnight.replace(hour=6), "UTC"
    )
    await hass.config.async_set_time_zone("UTC")
    profile = profile_for(data)
    profile["capture"] |= {"frames": 1, "offsets": [0]}
    profile["notifications"] = {
        "mode": "push",
        "recipients": [
            "action:notify.mobile_app_example_m5_quiet",
            "action:notify.mobile_app_example_m5_exempt",
        ],
        "quiet": {
            "start": (now - timedelta(minutes=3)).strftime("%H:%M"),
            "end": (now + timedelta(minutes=3)).strftime("%H:%M"),
        },
        "quiet_exempt": ["action:notify.mobile_app_example_m5_exempt"],
    }
    key = await create_rule(client, profile, "operate")
    with patch(
        "custom_components.ha_cem.capture.async_get_image",
        AsyncMock(return_value=SimpleNamespace(content=jpeg(9))),
    ):
        hass.bus.async_fire("example_m3_detection")
        engine = await finish_jobs(hass)
    listing = await engine.store.listing(key, 0)
    event = await get_event(client, listing["events"][0]["id"])
    assert len(event["frames"]) == 1
    assert len(quieted) == 0 and len(exempt) == 1
    assert {attempt["outcome"] for attempt in event["attempts"]} == {
        "quiet_hours",
        "submitted",
    }
