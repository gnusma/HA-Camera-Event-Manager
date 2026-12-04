"""M4 archive behavior with isolated HA configuration, SQLite and real files."""

import errno
import json
import os
import shutil
import sqlite3
from contextlib import closing
from datetime import UTC, datetime, timedelta
from unittest.mock import patch
from uuid import uuid4

import pytest

from custom_components.ha_cem.const import DOMAIN
from custom_components.ha_cem.event_store import SCHEMA, EventStore
from custom_components.ha_cem.repository import RequestError
from custom_components.ha_cem.retention import POLICY, save_policy
from tests.fixtures.ha_cem_fixture.camera import jpeg
from tests.ha.test_m1 import start
from tests.ha.test_m3 import get_event

CAMERA = "registry:synthetic_archive_camera"


def event_at(days=0, **changes):
    return {
        "id": uuid4().hex,
        "created_at": (datetime.now(UTC) - timedelta(days=days)).isoformat(),
        "rule_id": "",
        "name": "Synthetic archive rule",
        "label": "Synthetic detection",
        "site": "Synthetic site",
        "test": False,
        "cameras": [
            {
                "id": CAMERA,
                "name": "Synthetic archive camera",
                "live_entity": "camera.example_archive",
                "requested": 1,
                "errors": [],
            }
        ],
        "primary_camera_id": CAMERA,
        "image_policy": "last_valid",
    } | changes


def frame_for(event):
    return {
        "id": uuid4().hex,
        "event_id": event["id"],
        "camera_id": CAMERA,
        "sequence": 1,
        "captured_at": event["created_at"],
        "adapter": "native",
    }


async def persist(store, event, with_frame=True):
    await store.begin(event)
    if with_frame:
        frame = frame_for(event)
        await store.save_frame(frame, jpeg(42))
    await store.finish(event, "completed")
    return frame if with_frame else None


async def test_duplicate_frame_sequence_does_not_publish_an_orphan(hass):
    store = EventStore(hass)
    await store.open()
    event = event_at()
    original = await persist(store, event)
    duplicate = frame_for(event)
    with pytest.raises(RequestError, match="event_storage_failed"):
        await store.save_frame(duplicate, jpeg(43))

    def check_files():
        assert store.path(event["id"], original["id"]).read_bytes() == jpeg(42)
        assert not store.path(event["id"], duplicate["id"]).exists()

    await hass.async_add_executor_job(check_files)
    await store.close()


async def test_m3_migration_and_exact_links(hass, hass_client):
    old = EventStore(hass)
    event = event_at(2)
    frame = frame_for(event)
    image = jpeg(17)

    def make_v1():
        path = old.path(event["id"], frame["id"])
        path.parent.mkdir(parents=True)
        path.write_bytes(image)
        with closing(sqlite3.connect(old.database)) as conn, conn:
            conn.executescript(SCHEMA + "PRAGMA user_version=1;")
            conn.execute(
                "INSERT INTO events VALUES(?,?,?,?,?)",
                (event["id"], event["created_at"], "", "completed", json.dumps(event)),
            )
            conn.execute(
                "INSERT INTO frames VALUES(?,?,?,?,?,?,?)",
                (
                    frame["id"],
                    event["id"],
                    CAMERA,
                    1,
                    event["created_at"],
                    len(image),
                    "native",
                ),
            )

    await hass.async_add_executor_job(make_v1)
    entry, _ = await start(hass)
    client = await hass_client()
    store = hass.data[DOMAIN].runtime.events.store
    version = await store.run(
        lambda conn: conn.execute("PRAGMA user_version").fetchone()[0]
    )
    assert version == 3
    archived = await get_event(client, event["id"])
    assert {key: archived[key] for key in event} == event
    assert archived["metadata"]["revision"] == 0
    route = f"/api/ha_cem/events/{event['id']}/frames/{frame['id']}"
    assert await (await client.get(route)).read() == image
    thumb = await client.get(route + "?thumb=1")
    assert thumb.status == 200 and thumb.headers["Cache-Control"] == "private, no-store"
    assert (await thumb.read()).startswith(b"\xff\xd8")
    assert (await store.gallery({"camera": CAMERA}))["events"][0]["id"] == event["id"]
    assert await hass.config_entries.async_reload(entry.entry_id)
    assert await get_event(client, event["id"]) == archived


async def test_gallery_keyset_filters_annotations_and_permissions(
    hass,
    hass_client,
    hass_read_only_access_token,
    hass_client_no_auth,
):
    await start(hass)
    store = hass.data[DOMAIN].runtime.events.store
    stamp = datetime(2026, 12, 1, 21, tzinfo=UTC).isoformat()
    keys = []
    for _ in range(28):
        event = event_at(created_at=stamp)
        keys.append(event["id"])
        await persist(store, event, False)
    client = await hass_client()
    listing = "/api/ha_cem/events"
    first = await (await client.get(listing, params={"camera": CAMERA})).json()
    assert len(first["events"]) == 25
    await persist(store, event_at(), False)
    second = await (
        await client.get(
            listing,
            params={
                "cursor": "|".join(first["next_cursor"]),
                "camera": CAMERA,
            },
        )
    ).json()
    assert second["next_cursor"] is None
    assert [row["id"] for row in first["events"] + second["events"]] == sorted(
        keys, reverse=True
    )
    await hass.config.async_set_time_zone("Europe/Sofia")
    dates = await client.get(
        listing, params={"from": "2026-12-01", "before": "2026-12-02"}
    )
    assert len((await dates.json())["events"]) == 25
    assert (
        await client.get(listing, params={"from": "2026-12-02", "before": "2026-12-01"})
    ).status == 400
    assert (
        await client.get(listing, params={"camera": "invalid' OR 1=1"})
    ).status == 200
    key = keys[0]
    path = f"{listing}/{key}"
    data = {
        "revision": 0,
        "protected": True,
        "reviewed": True,
        "favorite": True,
        "notes": "Synthetic review",
        "tags": [" yard ", "yard", "test"],
    }
    assert (await client.post(path, json=data)).status == 200
    assert (await client.post(path, json=data)).status == 409
    saved = await get_event(client, key)
    assert saved["metadata"]["tags"] == ["yard", "test"]
    filtered = await (
        await client.get(
            listing,
            params={
                "reviewed": "true",
                "favorite": "true",
                "protected": "true",
                "site": event["site"],
                "detection": event["label"],
            },
        )
    ).json()
    assert [row["id"] for row in filtered["events"]] == [key]
    counts = await (await client.get("/api/ha_cem/event_choices")).json()
    assert (counts["count"], counts["unreviewed"], counts["protected"]) == (29, 28, 1)
    reader = await hass_client(hass_read_only_access_token)
    anonymous = await hass_client_no_auth()
    for path in (
        listing,
        "/api/ha_cem/archive",
        "/api/ha_cem/event_choices",
        "/api/ha_cem/legacy",
    ):
        assert (await reader.get(path)).status in {401, 403}
        assert (await anonymous.get(path)).status == 401
    assert (
        await reader.post("/api/ha_cem/retention", json={"operation": "preview"})
    ).status in {401, 403}


async def test_retention_confirmation_protection_and_ownership(
    hass, hass_client, tmp_path
):
    await start(hass)
    runtime = hass.data[DOMAIN].runtime
    store = runtime.events.store
    old, protected, fresh, symlink, raced = (
        event_at(days) for days in (45, 50, 1, 45, 45)
    )
    frames = {}
    for event in (old, protected, fresh, symlink, raced):
        frame = await persist(store, event)
        frames[event["id"]] = store.path(event["id"], frame["id"])
    await store.annotate(protected["id"], {"revision": 0, "protected": True})
    unrelated = frames[old["id"]].with_name("unrelated.jpg")
    unrelated.write_bytes(jpeg(1))
    outside = tmp_path / "outside.jpg"
    outside.write_bytes(jpeg(2))
    frames[symlink["id"]].unlink()
    frames[symlink["id"]].symlink_to(outside)
    client = await hass_client()
    route = "/api/ha_cem/retention"
    preview = await (await client.post(route, json={"operation": "preview"})).json()
    assert {row["id"] for row in preview["candidates"]} == {
        old["id"],
        symlink["id"],
        raced["id"],
    }
    assert frames[old["id"]].is_file()
    execute = {"operation": "execute", "token": preview["token"]}
    assert (await client.post(route, json=execute)).status == 400
    with pytest.raises(RequestError, match="stale_cleanup_plan"):
        await runtime.archive.execute(preview["token"], "another_admin")
    await store.annotate(raced["id"], {"revision": 0, "protected": True})
    response = await client.post(route, json=execute | {"confirmed": True})
    assert response.status == 200
    result = (await response.json())["run"]
    assert {key: row["events"] for key, row in result["outcomes"].items()} == {
        "removed": 1,
        "skipped": 1,
        "unsafe": 1,
    }
    assert (await client.post(route, json=execute | {"confirmed": True})).status == 409
    assert not frames[old["id"]].exists()
    assert (await client.get(f"/api/ha_cem/events/{old['id']}")).status == 404
    assert all(frames[event["id"]].is_file() for event in (protected, fresh, raced))
    assert frames[symlink["id"]].is_symlink()
    assert (unrelated.read_bytes(), outside.read_bytes()) == (jpeg(1), jpeg(2))


async def test_recovery_after_file_removal_and_rollback(hass):
    entry, _ = await start(hass)
    runtime = hass.data[DOMAIN].runtime
    store = runtime.events.store
    old = event_at(45)
    frame = await persist(store, old)
    plan = await runtime.archive.preview("synthetic_admin")
    # Inject a DB failure after the filesystem step, before event/audit commit.
    original = runtime.archive._remove

    def interrupted(conn, item, now):
        original(conn, item, now)
        raise sqlite3.OperationalError("synthetic interruption")

    with (
        patch.object(runtime.archive, "_remove", interrupted),
        pytest.raises(RequestError, match="event_storage_failed"),
    ):
        await runtime.archive.execute(plan["token"], "synthetic_admin")
    assert (await store.get(old["id"]))["frames"][0]["id"] == frame["id"]
    assert not store.path(old["id"], frame["id"]).exists()
    pending = (await runtime.archive.status())["runs"][0]
    assert pending["finished_at"] is None
    assert await hass.config_entries.async_reload(entry.entry_id)
    current = hass.data[DOMAIN].runtime
    with pytest.raises(RequestError, match="not_found"):
        await current.events.store.get(old["id"])
    run = (await current.archive.status())["runs"][0]
    assert run["id"] == pending["id"] and run["finished_at"]
    assert run["outcomes"]["removed"]["files"] == 1
    assert await hass.config_entries.async_reload(entry.entry_id)
    assert (await hass.data[DOMAIN].runtime.archive.status())["runs"] == [run]


async def test_storage_and_retention_limits(hass, hass_client):
    await start(hass)
    runtime = hass.data[DOMAIN].runtime
    store = runtime.events.store
    client = await hass_client()
    probe = await client.post(
        "/api/ha_cem/archive/verify", json={"root": "managed_default"}
    )
    assert probe.status == 200
    assert (await probe.json())["total_bytes"] > 0
    assert (
        await client.post("/api/ha_cem/archive/verify", json={"root": "../media"})
    ).status == 400
    expired = event_at(40)
    kept = event_at(40, storage={"retention_days": 65})
    inherited = event_at(40, storage={"retention_days": 0})
    override = event_at(5)
    for row in (expired, kept, inherited, override):
        await persist(store, row)
    await store.annotate(override["id"], {"revision": 0, "retention_days": 1})
    await runtime.archive.automatic(datetime.now(UTC))
    assert await store.get(expired["id"])
    values = POLICY({"automatic": True, "camera_days": {CAMERA: 50}})
    policy_path = "/api/ha_cem/archive"
    policy = {"revision": 0, "values": values}
    assert (await client.post(policy_path, json=policy)).status == 400
    assert (
        await client.post(policy_path, json=policy | {"confirmed": True})
    ).status == 200
    await runtime.archive.automatic(datetime.now(UTC))
    assert await store.get(inherited["id"])
    with pytest.raises(RequestError, match="not_found"):
        await store.get(override["id"])
    await store.run(save_policy, 1, POLICY({"automatic": True, "retention_days": 30}))
    await runtime.archive.automatic(datetime.now(UTC))
    assert await store.get(inherited["id"])
    await runtime.archive.automatic(datetime.now(UTC) + timedelta(days=1))
    with pytest.raises(RequestError, match="not_found"):
        await store.get(inherited["id"])
    assert await store.get(kept["id"])
    spare = event_at()
    await store.begin(spare)
    frame = frame_for(spare)
    with (
        patch.object(
            shutil, "disk_usage", return_value=shutil._ntuple_diskusage(1024, 1024, 0)
        ),
        pytest.raises(RequestError, match="archive_low_space"),
    ):
        await store.save_frame(frame, jpeg(1))
    with (
        patch.object(
            os, "link", side_effect=OSError(errno.ENOSPC, "synthetic full disk")
        ),
        pytest.raises(RequestError, match="event_storage_failed"),
    ):
        await store.save_frame(frame, jpeg(1))
    assert (await store.get(spare["id"]))["frames"] == []
    assert not store.path(spare["id"], frame["id"]).exists()
    large_jpeg = jpeg(6) + bytes(700 * 1024)
    await store.run(save_policy, 2, POLICY({"quota_mb": 2}))
    quota_profile = uuid4().hex
    own = event_at(rule_id=quota_profile, storage={"quota_mb": 1})
    await store.begin(own)
    await store.save_frame(frame_for(own), large_jpeg)
    await store.finish(own, "completed")
    next_event = event_at(rule_id=quota_profile, storage={"quota_mb": 1})
    await store.begin(next_event)
    with pytest.raises(RequestError, match="profile_storage_limit"):
        await store.save_frame(frame_for(next_event), large_jpeg)
    await store.run(save_policy, 3, POLICY({"quota_mb": 1}))
    other = event_at(rule_id=uuid4().hex)
    await store.begin(other)
    with pytest.raises(RequestError, match="event_storage_limit"):
        await store.save_frame(frame_for(other), large_jpeg)
    assert len((await store.get(own["id"]))["frames"]) == 1


async def test_legacy_read_only_preview(hass, hass_client, tmp_path):
    await start(hass)
    runtime = hass.data[DOMAIN].runtime
    path = tmp_path / "synthetic_media"
    path.mkdir()
    hass.config.media_dirs["local"] = str(path)
    first = path / "CAM16_20251114_140500_01.jpg"
    first.write_bytes(jpeg(1))
    (path / "cam16_20251114_140500_01.jpg").write_bytes(jpeg(2))
    (path / "CAM16_20251114_140500_03.jpg").write_bytes(jpeg(3))
    (path / "CAM16_20251114_140500_02.jpg").symlink_to(first)
    client = await hass_client()
    route = "/api/ha_cem/legacy"
    response = await client.get(route, params={"root": "local"})
    assert response.status == 200
    body = await response.json()
    group = body["groups"][0]
    assert group["duplicates"] == 1
    assert [item["sequence"] for item in group["frames"]] == [1, 3]
    key = group["frames"][1]["id"]
    with pytest.raises(RequestError, match="legacy_frame_unavailable"):
        await runtime.legacy.image(body["token"], key, "another_admin")
    photo = f"{route}/{body['token']}/{key}"
    assert (await client.get(photo)).status == 200
    replacement = path / "replacement.jpg"
    replacement.write_bytes(jpeg(4))
    replacement.replace(path / "CAM16_20251114_140500_03.jpg")
    assert (await client.get(photo)).status == 404
    assert (await client.get(route, params={"root": "../"})).status == 400
    assert first.read_bytes() == jpeg(1)
