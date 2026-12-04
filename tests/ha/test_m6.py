"""M6 backup round-trip with the real archive schema and synthetic media."""

import asyncio
import fcntl
import resource
import shutil
import sqlite3
from base64 import b64decode
from contextlib import closing
from datetime import UTC, datetime
from statistics import median
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import pytest

from custom_components.ha_cem.const import DOMAIN
from custom_components.ha_cem.event_store import EventStore
from custom_components.ha_cem.repository import RequestError
from custom_components.ha_cem.schema import PROFILE
from scripts.archive_backup import DATABASE, STORE, backup, restore
from tests.fixtures.ha_cem_fixture.camera import jpeg
from tests.ha.test_m1 import reference, start
from tests.ha.test_m2 import save_draft
from tests.ha.test_m3 import profile_for
from tests.ha.test_m4 import event_at, persist


async def test_camera_preview_requires_admin_and_local_mains_confirmation(
    hass, hass_client, hass_read_only_access_token, hass_client_no_auth, monkeypatch
):
    _, discovery = await start(hass)
    client = await hass_client()
    reader = await hass_client(hass_read_only_access_token)
    anonymous = await hass_client_no_auth()
    route = "/api/ha_cem/camera_preview"
    camera = reference(discovery["rows"]["yard"])
    data = {"camera": camera, "confirmed_local_mains": True}
    still = AsyncMock(return_value=jpeg(42))
    camera_entity = SimpleNamespace(
        use_stream_for_stills=False, is_on=True, async_camera_image=still
    )
    monkeypatch.setattr(
        "custom_components.ha_cem.capture.get_camera_from_entity_id",
        lambda *_: camera_entity,
    )
    assert (await anonymous.post(route, json=data)).status == 401
    assert (await reader.post(route, json=data)).status in {401, 403}
    assert (await client.post(route, json={"camera": camera})).status == 400
    still.assert_not_awaited()

    response = await client.post(route, json=data)
    assert response.status == 200
    assert response.headers["Cache-Control"] == "private, no-store"
    assert b64decode((await response.json())["jpeg"]).startswith(b"\xff\xd8")
    still.assert_awaited_once_with(width=240, height=160)
    engine = hass.data[DOMAIN].runtime.events
    assert (await engine.store.gallery({}))["events"] == []

    camera_entity.use_stream_for_stills = True
    response = await client.post(route, json=data)
    assert response.status == 422
    camera_entity.use_stream_for_stills = False

    active_pause = [{"channel": "capture", "scope": "global", "scope_id": ""}]
    with patch.object(engine.pauses, "active", AsyncMock(return_value=active_pause)):
        response = await client.post(route, json=data)
    assert response.status == 409
    assert (await response.json())["code"] == "preview_capture_paused"

    profile = profile_for(discovery)
    profile["cameras"][0].update(
        ref=camera, live=camera, capture=camera, power="battery"
    )
    profile["primary_camera_id"] = camera["id"]
    await save_draft(client, {"profile": profile})
    blocked = await client.post(route, json=data)
    assert blocked.status == 422
    assert (await blocked.json())["code"] == "preview_power_policy"
    still.assert_awaited_once_with(width=240, height=160)


async def test_archive_backup_restore(hass, tmp_path, monkeypatch):
    source = tmp_path.resolve() / "instance"
    monkeypatch.setattr(hass.config, "config_dir", str(source))
    store = EventStore(hass)
    await store.open()
    event = event_at()
    frame = await persist(store, event)
    await store.close()
    saved = tmp_path / "backup"
    staged = tmp_path / "staged"

    def exercise():
        (source / "configuration.yaml").touch()
        lock_path = source / ".ha_run.lock"
        lock_path.touch()
        (source / STORE).write_text('{"data":{"profiles":[]}}', encoding="utf-8")
        (source / ".storage/auth").write_text("excluded fixture", encoding="utf-8")
        image = store.path(event["id"], frame["id"])
        image.with_name("orphan.jpg").write_bytes(jpeg(7))

        with lock_path.open("rb") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            with pytest.raises(ValueError, match="Stop the Home Assistant"):
                backup(source, saved)
            assert not saved.exists()

        backup(source, saved)
        restore(saved, staged)
        with pytest.raises(FileExistsError):
            restore(saved, staged)
        assert (staged / STORE).read_bytes() == (source / STORE).read_bytes()
        assert list(staged.rglob("*.jpg")) == [staged / image.relative_to(source)]
        assert (staged / image.relative_to(source)).read_bytes() == jpeg(42)
        assert not (staged / ".storage/auth").exists()
        with closing(sqlite3.connect(staged / DATABASE)) as conn:
            assert conn.execute("SELECT id,status FROM events").fetchall() == [
                (event["id"], "completed")
            ]
            assert conn.execute("SELECT id,event_id FROM frames").fetchall() == [
                (frame["id"], event["id"])
            ]

        damaged = tmp_path / "damaged"
        shutil.copytree(saved, damaged)
        damaged_image = damaged / image.relative_to(source)
        damaged_image.write_bytes(b"\x00" * damaged_image.stat().st_size)
        with pytest.raises(ValueError, match="file list or checksum mismatch"):
            restore(damaged, tmp_path / "rejected")
        assert not (tmp_path / "rejected").exists()

        (source / STORE).unlink()
        backup(source, tmp_path / "archive-only")
        restore(tmp_path / "archive-only", tmp_path / "archive-only-staged")
        assert not (tmp_path / "archive-only-staged" / STORE).exists()

    await hass.async_add_executor_job(exercise)


async def test_capture_admission_under_synthetic_burst(hass):
    _, discovery = await start(hass)
    engine = hass.data[DOMAIN].runtime.events
    profile = profile_for(discovery)
    profile["capture"].update(frames=3, offsets=[0, 1, 2])
    target = "notify.mobile_app_example_m6_burst"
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
    profile["cameras"] = []
    for index in range(20):
        entity_id = f"camera.example_m6_burst_{index}"
        hass.states.async_set(entity_id, "idle")
        ref = {"id": f"state:{entity_id}", "entity_id": entity_id}
        profile["cameras"].append(
            dict(
                ref=ref, capture=ref, live=ref, power="mains", connection="local_direct"
            )
        )
    camera_ids = [selection["ref"]["id"] for selection in profile["cameras"]]
    profile["primary_camera_id"] = camera_ids[0]
    profile = PROFILE(profile)
    in_flight = peak = 0
    image = jpeg(6)
    delivered = {}
    lag = []

    async def get_image(*args, **kwargs):
        nonlocal in_flight, peak
        in_flight += 1
        peak = max(peak, in_flight)
        try:
            await asyncio.sleep(0.025)
            return SimpleNamespace(content=image)
        finally:
            in_flight -= 1

    async def sink(call):
        event_id = call.data["data"]["clickAction"].split("?")[0].rsplit("/", 1)[1]
        delivered[event_id] = datetime.now(UTC)

    async def sample_loop():
        while True:
            deadline = hass.loop.time() + 0.01
            await asyncio.sleep(0.01)
            lag.append((hass.loop.time() - deadline) * 1000)

    hass.services.async_register("notify", target.split(".")[1], sink)
    sampler = asyncio.create_task(sample_loop())
    try:
        with patch("custom_components.ha_cem.capture.async_get_image", get_image):
            events = [
                engine.enqueue(profile, camera_ids[index : index + 2], [])
                for index in range(0, 16, 2)
            ]
            for index in (16, 18):
                with pytest.raises(RequestError, match="capture_busy"):
                    engine.enqueue(profile, camera_ids[index : index + 2], [])
            await asyncio.gather(*tuple(engine.jobs))
    finally:
        sampler.cancel()
        await asyncio.gather(sampler, return_exceptions=True)

    assert 1 < peak <= 4
    assert set(events) == delivered.keys()
    latency = []
    media_bytes = 0
    for key in events:
        event = await engine.store.get(key)
        assert event["status"] == "completed"
        assert len(event["frames"]) == 6
        assert [item["outcome"] for item in event["attempts"]] == ["submitted"]
        first = datetime.fromisoformat(event["frames"][0]["captured_at"])
        latency.append((delivered[key] - first).total_seconds() * 1000)
        media_bytes += sum(frame["bytes"] for frame in event["frames"])
    print(
        f"8/10 jobs admitted, peak={peak}, 48 JPEGs / {media_bytes} bytes, "
        f"first frame to local notification median={median(latency):.1f} ms, "
        f"max={max(latency):.1f} ms, "
        f"loop overshoot max={max(lag):.1f} ms, "
        f"process peak RSS={resource.getrusage(resource.RUSAGE_SELF).ru_maxrss} KiB"
    )
