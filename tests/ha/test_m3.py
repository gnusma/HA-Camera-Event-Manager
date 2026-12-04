"""M3 event identity, capture policy, scoped pauses and payload integrity."""

import asyncio
from copy import deepcopy
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch
from uuid import uuid4

import pytest
from homeassistant.core import CoreState

from custom_components.ha_cem.capture import frame_schedule
from custom_components.ha_cem.const import DOMAIN
from custom_components.ha_cem.event_store import jpeg_bytes
from custom_components.ha_cem.notify import android_payload
from custom_components.ha_cem.pauses import eligible_cameras
from custom_components.ha_cem.repository import RequestError
from custom_components.ha_cem.schema import PROFILE
from tests.fixtures.ha_cem_fixture.camera import jpeg
from tests.ha.test_m1 import reference, start
from tests.ha.test_m2 import rule_payload, save_draft


def profile_for(data):
    profile = rule_payload(data, kind="bus", event_type="example_m3_detection")[
        "profile"
    ]
    profile["cameras"][0].update(power="mains", connection="local_direct")
    profile["capture"] = {"frames": 2, "offsets": [0, 1], "retries": 0}
    profile["notifications"] = {"mode": "archive"}
    return profile


async def finish_jobs(hass):
    await hass.async_block_till_done()
    engine = hass.data[DOMAIN].runtime.events
    await asyncio.gather(*tuple(engine.jobs))
    return engine


async def create_rule(client, profile, mode):
    draft = await save_draft(client, {"profile": profile})
    result = await client.post(
        "/api/ha_cem/rules",
        json={
            "operation": "apply",
            "id": draft["id"],
            "draft_revision": draft["revision"],
            "revision": 0,
            "mode": mode,
            "confirmed": True,
        },
    )
    assert result.status == 200
    return draft["id"]


async def get_event(client, event_id):
    response = await client.get(f"/api/ha_cem/events/{event_id}")
    assert response.status == 200
    return (await response.json())["event"]


async def test_events_immutable_auth_partial_and_restart(
    hass, hass_client, hass_read_only_access_token, hass_client_no_auth
):
    entry, data = await start(hass)
    hass.state = CoreState.running
    client = await hass_client()
    profile = profile_for(data)
    passive = await create_rule(client, profile, "evaluate")
    hass.bus.async_fire("example_m3_detection")
    engine = await finish_jobs(hass)
    assert not (await engine.store.listing(passive, 0))["events"]
    key = await create_rule(client, profile, "operate")
    p1, p2, p3 = jpeg(5), jpeg(7), jpeg(9)
    captured = AsyncMock(
        side_effect=[
            SimpleNamespace(content=p1),
            SimpleNamespace(content=b"invalid"),
            SimpleNamespace(content=p2),
            SimpleNamespace(content=p3),
        ]
    )
    with patch("custom_components.ha_cem.capture.async_get_image", captured):
        hass.bus.async_fire("example_m3_detection")
        await finish_jobs(hass)
        first = (await engine.store.listing(key, 0))["events"][0]["id"]
        hass.bus.async_fire("example_m3_detection")
        await finish_jobs(hass)
        second = (await engine.store.listing(key, 0))["events"][0]["id"]
    assert first != second
    assert captured.await_count == 4
    one = await get_event(client, first)
    two = await get_event(client, second)
    assert (one["status"], len(one["frames"])) == ("partial", 1)
    assert (two["status"], len(two["frames"])) == ("completed", 2)
    route = f"/api/ha_cem/events/{first}/frames/{one['frames'][0]['id']}"
    assert await (await client.get(route)).read() == p1
    wrong = f"/api/ha_cem/events/{second}/frames/{one['frames'][0]['id']}"
    assert (await client.get(wrong)).status == 404
    reader = await hass_client(hass_read_only_access_token)
    anonymous = await hass_client_no_auth()
    for path in (route, f"/api/ha_cem/events/{first}", "/api/ha_cem/pauses"):
        assert (await reader.get(path)).status in {401, 403}
        assert (await anonymous.get(path)).status == 401
    assert await hass.config_entries.async_reload(entry.entry_id)
    assert await get_event(client, first) == one
    assert await (await client.get(route)).read() == p1


async def test_battery_default_no_wake_and_explicit_test(hass, hass_client):
    _, data = await start(hass)
    client = await hass_client()
    profile = profile_for(data)
    profile["cameras"][0].update(power="battery", wake_allowed=False)
    payload = {"kind": "snapshot", "confirmed": True, "profile": profile}
    assert (
        await client.post("/api/ha_cem/event_test", json=payload | {"confirmed": False})
    ).status == 400
    image = AsyncMock(return_value=SimpleNamespace(content=jpeg(3)))
    camera = SimpleNamespace(use_stream_for_stills=False)
    with (
        patch("custom_components.ha_cem.capture.async_get_image", image),
        patch(
            "custom_components.ha_cem.capture.get_camera_from_entity_id",
            return_value=camera,
        ),
    ):
        response = await client.post("/api/ha_cem/event_test", json=payload)
        await finish_jobs(hass)
        assert not (await get_event(client, (await response.json())["event_id"]))[
            "frames"
        ]
        image.assert_not_awaited()
        profile["cameras"][0]["wake_allowed"] = True
        response = await client.post("/api/ha_cem/event_test", json=payload)
        await finish_jobs(hass)
        assert (
            len(
                (await get_event(client, (await response.json())["event_id"]))["frames"]
            )
            == 1
        )
        image.assert_awaited_once()


async def test_pause_channel_overlap_reloads_and_expires(hass, hass_client):
    entry, _ = await start(hass)
    client = await hass_client()
    key = uuid4().hex
    base = {"id": key, "operation": "pause", "minutes": 240, "confirmed": True}
    assert (
        await client.post("/api/ha_cem/pauses", json=base | {"confirmed": False})
    ).status == 400
    assert (await client.post("/api/ha_cem/pauses", json=base)).status == 200
    assert (await client.post("/api/ha_cem/pauses", json=base)).status == 200
    hold = uuid4().hex
    assert (
        await client.post(
            "/api/ha_cem/pauses",
            json=base
            | {
                "id": hold,
                "operation": "disable",
                "channel": "push",
            },
        )
    ).status == 200
    assert await hass.config_entries.async_reload(entry.entry_id)
    engine = hass.data[DOMAIN].runtime.events
    rows = await engine.pauses.active()
    assert len(rows) == 2
    expiry = next(row["expires_at"] for row in rows if row["id"] == key)
    extend = base | {"operation": "extend", "revision": 1, "minutes": 480}
    assert (await client.post("/api/ha_cem/pauses", json=extend)).status == 200
    assert (await client.post("/api/ha_cem/pauses", json=extend)).status == 409
    assert (
        next(
            row["expires_at"]
            for row in await engine.pauses.active()
            if row["id"] == key
        )
        > expiry
    )
    future = (datetime.now(UTC) + timedelta(days=1)).isoformat()
    with patch("custom_components.ha_cem.pauses.utc_now", return_value=future):
        assert [row["id"] for row in await engine.pauses.active()] == [hold]
    resume = {"id": hold, "revision": 1, "operation": "resume", "confirmed": True}
    assert (await client.post("/api/ha_cem/pauses", json=resume)).status == 200
    assert (await client.post("/api/ha_cem/pauses", json=resume)).status == 200
    assert [row["id"] for row in await engine.pauses.active()] == [key]


async def test_mixed_group_push_filters_paused_camera_but_keeps_frames(
    hass, hass_client
):
    _, data = await start(hass)
    hass.state = CoreState.running
    client = await hass_client()
    profile = profile_for(data)
    yard = reference(data["rows"]["yard"])
    profile["cameras"].append(
        {
            "ref": yard,
            "capture": yard,
            "live": yard,
            "power": "mains",
            "connection": "local_direct",
        }
    )
    profile["capture"].update(frames=1, offsets=[0])
    target = "notify.mobile_app_example_m3_test"
    profile["notifications"] = {
        "mode": "push",
        "recipients": [f"action:{target}"],
        "mappings": [
            {
                "destination_id": f"action:{target}",
                "device_id": "synthetic",
                "platform": "android",
            }
        ],
    }
    calls = []

    async def sink(call):
        calls.append(dict(call.data))

    hass.services.async_register("notify", "mobile_app_example_m3_test", sink)
    key = await create_rule(client, profile, "operate")
    primary = profile["primary_camera_id"]
    pause = {
        "operation": "pause",
        "scope": "camera",
        "scope_id": primary,
        "channel": "push",
        "minutes": 240,
        "confirmed": True,
    }
    assert (await client.post("/api/ha_cem/pauses", json=pause)).status == 200
    image = AsyncMock(return_value=SimpleNamespace(content=jpeg(5)))
    with patch("custom_components.ha_cem.capture.async_get_image", image):
        hass.bus.async_fire("example_m3_detection")
        engine = await finish_jobs(hass)
    latest = (await engine.store.listing(key, 0))["events"][0]["id"]
    event = await get_event(client, latest)
    assert len(calls) == 1, (event["status"], event["cameras"], event["attempts"])
    assert len(event["frames"]) == 2
    frame = next(row for row in event["frames"] if row["camera_id"] == yard["id"])
    payload = calls[0]["data"]
    assert payload["image"].endswith(frame["id"])
    assert calls[0]["message"].count("1 snapshots saved") == 1
    assert [row["title"] for row in payload["actions"]] == [
        "Snapshot",
        "Archive",
        "Live View",
    ]
    assert payload["actions"][-1]["uri"] == f"entityId:{yard['entity_id']}"
    assert (payload["ttl"], payload["priority"], payload["channel"]) == (
        0,
        "high",
        "Security",
    )
    assert event["attempts"][0]["outcome"] == "submitted"


async def test_capture_script_and_owned_frame_read(hass, hass_client):
    _, data = await start(hass)
    client = await hass_client()
    profile = profile_for(data)
    plan = profile["capture"]
    plan["method"] = "existing_script"
    plan["script"] = [reference(data["rows"]["snapshot_fixture"])]
    plan["script_filename_field"] = "file"
    plan["script_camera_field"] = "camera_id"
    image = jpeg(19)

    async def script_sink(call):
        from pathlib import Path

        assert call.data["camera_id"] == data["rows"]["gate"].entity_id
        await hass.async_add_executor_job(Path(call.data["file"]).write_bytes, image)

    hass.services.async_register("script", "example_snapshot_fixture", script_sink)
    response = await client.post(
        "/api/ha_cem/event_test",
        json={
            "kind": "snapshot",
            "profile": profile,
            "confirmed": True,
        },
    )
    engine = await finish_jobs(hass)
    event = await get_event(client, (await response.json())["event_id"])
    assert event["status"] == "completed"
    frame = event["frames"][0]
    assert frame["adapter"] == "existing_script"
    assert await engine.store.read_frame(event["id"], frame["id"]) == image


async def test_interrupted_job_reconciles_without_resending(hass):
    entry, data = await start(hass)
    engine = hass.data[DOMAIN].runtime.events
    profile = PROFILE(profile_for(data))
    now = datetime.now(UTC).isoformat()
    event, _ = engine._payload(
        profile, [profile["primary_camera_id"]], [], "", 0, now, True
    )
    await engine.store.begin(event)
    await engine.store.attempt(event["id"], now, "push", "synthetic", "submitting")
    assert await hass.config_entries.async_reload(entry.entry_id)
    restored = await hass.data[DOMAIN].runtime.events.store.get(event["id"])
    assert restored["status"] == "interrupted"
    assert restored["attempts"][0]["outcome"] == "unknown_after_restart"


def test_sensor_channel_overlap_and_default_capture_schedule():
    event = {
        "site": "Site",
        "group": "Group",
        "rule_id": "rule",
        "cameras": [
            {"id": "a"},
            {"id": "b"},
        ],
        "sources": [
            {"ref_id": "sensor1", "cameras": ["a"]},
            {"ref_id": "sensor2", "cameras": ["b"]},
        ],
    }
    pauses = [
        {"scope": "sensor", "scope_id": "sensor1", "channel": "push"},
        {"scope": "group", "scope_id": "Group", "channel": "email"},
    ]
    assert eligible_cameras(event, pauses, "push") == {"b"}
    assert eligible_cameras(event, pauses, "email") == set()
    assert eligible_cameras(event, pauses, "capture") == {"a", "b"}
    assert frame_schedule(
        {"power": "mains", "frame_override": 0}, PROFILE({})["capture"]
    ) == [1, 3, 6]
    for broken in (b"", b"\xff\xd8garbage", b"not a jpeg"):
        with pytest.raises(RequestError):
            jpeg_bytes(broken)


def test_notification_exact_event_links_and_tag_policy():
    cameras = [{"id": "cam", "live_entity": "camera.example"}]
    event = {
        "id": "a" * 32,
        "primary_camera_id": "cam",
        "rule_id": "b" * 32,
        "image_policy": "last_valid",
    }
    first = {"id": "c" * 32, "camera_id": "cam"}
    last = {"id": "d" * 32, "camera_id": "cam"}
    config = PROFILE({})["notifications"]
    one = android_payload(event, config, cameras, [first, last])
    new = deepcopy(event) | {"id": "e" * 32}
    two = android_payload(new, config, cameras, [first])
    assert event["id"] in one["clickAction"] and last["id"] in one["image"]
    assert new["id"] in two["clickAction"]
    assert one["tag"] != two["tag"]
    config["tag_mode"] = "camera"
    assert (
        android_payload(event, config, cameras, [])["tag"]
        == android_payload(new, config, cameras, [])["tag"]
    )
