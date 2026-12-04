"""Real Core fixtures: passive discovery and durable disabled configuration."""

import asyncio
from copy import deepcopy
from unittest.mock import patch

import pytest
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.ha_cem.const import DOMAIN
from custom_components.ha_cem.discovery import safe, snapshot
from custom_components.ha_cem.repository import DraftRepository, RequestError
from tests.fixtures.ha_cem_fixture import seed


async def start(hass):
    fixture = MockConfigEntry(domain="ha_cem_fixture", title="Synthetic fixture")
    fixture.add_to_hass(hass)
    data = seed(hass, fixture)
    entry = MockConfigEntry(
        domain=DOMAIN, title="Camera Event Manager", unique_id=DOMAIN
    )
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry, data


def reference(row):
    return {"id": f"registry:{row.id}", "entity_id": row.entity_id}


def draft_payload(data, *, revision=0, draft_id=None):
    camera = reference(data["rows"]["gate"])
    payload = {
        "revision": revision,
        "step": 8,
        "profile": {
            "name": "Synthetic Gate Security",
            "enabled": False,
            "cameras": [
                {"ref": camera, "capture": camera, "live": camera, "power": "battery"}
            ],
            "primary_camera_id": camera["id"],
            "entities": [reference(data["rows"]["external_door"])],
            "notifications": {
                "mode": "both",
                "pause_hours": 4,
                "email_attachments": "all",
            },
        },
    }
    if draft_id:
        payload["id"] = draft_id
    return payload


async def test_catalog_all_domains_disabled_state_only_and_redaction(hass):
    _, data = await start(hass)
    catalog = snapshot(hass)
    same = [row for row in catalog["entities"] if row["device_id"] == data["device"].id]
    assert {
        "camera",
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
    } <= {row["domain"] for row in same}
    disabled = next(
        row for row in same if row["entity_id"] == data["rows"]["disabled"].entity_id
    )
    assert {"disabled", "registry_only"} <= set(disabled["flags"])
    state_only = next(
        row
        for row in catalog["entities"]
        if row["entity_id"] == "camera.example_state_only"
    )
    assert state_only["flags"] == ["state_only"]
    assert "synthetic-private-value" not in str(catalog)
    assert any("unavailable" in row["flags"] for row in catalog["entities"])
    assert data["counters"]["service_calls"] == 0


async def test_mobile_device_registration_is_not_a_destination_mapping(hass):
    await start(hass)
    mobile = MockConfigEntry(domain="mobile_app", data={"secret": "synthetic-secret"})
    mobile.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=mobile.entry_id,
        identifiers={("mobile_app", "example_fixture")},
        name="Synthetic Phone",
    )
    catalog = snapshot(hass)
    assert [row["id"] for row in catalog["mobile_devices"]] == [device.id]
    destination = next(
        row for row in catalog["recipients"] if row["kind"] == "mobile_app_action"
    )
    assert destination["platform"] == "unknown"
    assert "device_id" not in destination
    assert "synthetic-secret" not in str(catalog)


async def test_paginated_snapshot_is_consistent_and_expires(hass, hass_client):
    await start(hass)
    client = await hass_client()
    response = await client.get("/api/ha_cem/discovery?limit=2")
    assert response.status == 200
    first = await response.json()
    all_ids = [row["id"] for row in first["entities"]]
    offset = first["next_offset"]
    while offset is not None:
        response = await client.get(
            f"/api/ha_cem/discovery?snapshot_id={first['snapshot_id']}&offset={offset}&limit=2"
        )
        page = await response.json()
        all_ids.extend(row["id"] for row in page["entities"])
        offset = page["next_offset"]
    assert len(set(all_ids)) == len(all_ids) == first["total"]
    assert (await client.get("/api/ha_cem/discovery?limit=201")).status == 400
    assert (await client.get("/api/ha_cem/discovery?snapshot_id=missing")).status == 409


async def test_draft_roundtrip_revision_conflict_rename_and_reload(hass, hass_client):
    entry, data = await start(hass)
    client = await hass_client()
    response = await client.post("/api/ha_cem/drafts", json=draft_payload(data))
    assert response.status == 200
    first = (await response.json())["draft"]
    assert first["profile"]["enabled"] is False
    assert first["profile"]["notifications"]["pause_hours"] == 4
    assert first["profile"]["storage"]["retention_days"] == 30
    row = data["rows"]["gate"]
    er.async_get(hass).async_update_entity(
        row.entity_id, new_entity_id="camera.example_renamed_gate"
    )
    response = await client.get(f"/api/ha_cem/drafts/{first['id']}")
    reopened = await response.json()
    assert (
        reopened["draft"]["profile"]["cameras"][0]["ref"]["id"] == f"registry:{row.id}"
    )
    assert any("Renamed" in warning for warning in reopened["validation"]["warnings"])
    save = draft_payload(data, revision=first["revision"], draft_id=first["id"])
    save["profile"]["name"] = "Updated disabled draft"
    replies = await asyncio.gather(
        client.post("/api/ha_cem/drafts", json=save),
        client.post("/api/ha_cem/drafts", json=save),
    )
    assert sorted(reply.status for reply in replies) == [200, 409]
    assert await hass.config_entries.async_reload(entry.entry_id)
    loaded = await (await client.get(f"/api/ha_cem/drafts/{first['id']}")).json()
    assert loaded["draft"]["revision"] == 2
    assert loaded["draft"]["profile"]["enabled"] is False
    assert loaded["draft"]["profile"]["name"] == "Updated disabled draft"


@pytest.mark.parametrize(
    "mutation",
    ["enabled", "arbitrary_path", "unknown_field", "bad_revision", "bad_step"],
)
async def test_malformed_or_active_drafts_are_rejected(hass, hass_client, mutation):
    _, data = await start(hass)
    client = await hass_client()
    payload = draft_payload(data)
    if mutation == "enabled":
        payload["profile"]["enabled"] = True
    if mutation == "arbitrary_path":
        payload["profile"]["storage"] = {"root_id": "../../secrets.yaml"}
    if mutation == "unknown_field":
        payload["profile"]["execute_service"] = "switch.turn_on"
    if mutation == "bad_revision":
        payload["revision"] = True
    if mutation == "bad_step":
        payload["step"] = 13
    assert (await client.post("/api/ha_cem/drafts", json=payload)).status == 400


async def test_new_endpoints_deny_non_admin_and_anonymous(
    hass, hass_client, hass_read_only_access_token, hass_client_no_auth
):
    _, data = await start(hass)
    reader = await hass_client(hass_read_only_access_token)
    anonymous = await hass_client_no_auth()
    for client in (reader, anonymous):
        for path in ("discovery", "drafts", "settings"):
            assert (await client.get(f"/api/ha_cem/{path}")).status in {401, 403}
        assert (
            await client.post("/api/ha_cem/drafts", json=draft_payload(data))
        ).status in {401, 403}
        assert (
            await client.post("/api/ha_cem/validate", json={"profile": {}})
        ).status in {401, 403}
        assert (
            await client.post(
                "/api/ha_cem/settings", json={"revision": 0, "values": {}}
            )
        ).status in {401, 403}


async def test_storage_failure_is_atomic_and_unload_cleans_listeners(hass):
    entry, data = await start(hass)
    runtime = hass.data[DOMAIN].runtime
    repository = runtime.repository
    before = deepcopy(repository.data)
    with patch.object(
        repository.store, "async_save", side_effect=OSError("synthetic-sensitive-error")
    ):
        with pytest.raises(RequestError, match="storage_failed"):
            await repository.save(draft_payload(data))
    assert repository.data == before
    generation = runtime.generation
    er.async_get(hass).async_update_entity(
        data["rows"]["gate"].entity_id, name="Synthetic renamed display"
    )
    await hass.async_block_till_done()
    assert runtime.generation > generation
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert runtime.active is False
    assert runtime._timer is None
    assert not runtime._unsubscribes
    with pytest.raises(RequestError, match="not_loaded"):
        await repository.save(draft_payload(data))


async def test_settings_conflicts_and_validation_never_activate(hass, hass_client):
    _, data = await start(hass)
    client = await hass_client()
    response = await client.post(
        "/api/ha_cem/settings", json={"revision": 0, "values": {"pause_hours": 8}}
    )
    assert response.status == 200
    assert (await response.json())["values"]["pause_hours"] == 8
    assert (
        await client.post("/api/ha_cem/settings", json={"revision": 0, "values": {}})
    ).status == 409
    validation = await (
        await client.post(
            "/api/ha_cem/validate", json={"profile": draft_payload(data)["profile"]}
        )
    ).json()
    assert validation["activation_allowed"] is False
    assert validation["checks"]["storage_io"] == "event_store_available"
    assert (await client.post("/api/ha_cem/activate", json={})).status == 404
    assert data["counters"]["service_calls"] == 0


def test_metadata_redaction_is_recursive_and_bounded():
    cleaned = safe(
        {
            "nested": {"api_key": "synthetic-private"},
            "website": "https://example.invalid/?password=synthetic",
            "long": "a" * 2000,
        }
    )
    assert "synthetic-private" not in str(cleaned)
    assert cleaned["website"] == "[redacted]"
    assert len(cleaned["long"]) == 512


async def test_invalid_references_can_be_saved_only_as_disabled_drafts(
    hass, hass_client
):
    _, data = await start(hass)
    client = await hass_client()
    payload = draft_payload(data)
    payload["profile"]["entities"].append(
        {"id": "registry:missing", "entity_id": "sensor.example_missing"}
    )
    response = await client.post("/api/ha_cem/drafts", json=payload)
    assert response.status == 200
    result = await response.json()
    assert result["draft"]["profile"]["enabled"] is False
    assert result["validation"]["activation_allowed"] is False
    assert any(
        "Missing selected entity" in error for error in result["validation"]["errors"]
    )


async def test_request_bodies_are_bounded_and_json_only(hass, hass_client):
    await start(hass)
    client = await hass_client()
    assert (
        await client.post("/api/ha_cem/drafts", json={"profile": {"name": "x" * 70000}})
    ).status == 413
    assert (
        await client.post(
            "/api/ha_cem/drafts", data="{}", headers={"Content-Type": "text/plain"}
        )
    ).status == 415
    assert (
        await client.post(
            "/api/ha_cem/drafts",
            data="{broken",
            headers={"Content-Type": "application/json"},
        )
    ).status == 400


async def test_orphaned_metadata_is_labeled_and_secret_states_are_hidden(hass):
    await start(hass)
    hass.states.async_set("sensor.example_password", "synthetic-private-secret")
    with patch.object(hass.config_entries, "async_entries", return_value=[]):
        catalog = snapshot(hass)
    assert any("orphaned" in row["flags"] for row in catalog["entities"])
    assert "synthetic-private-secret" not in str(catalog)


@pytest.mark.parametrize(
    "corruption", ["enabled", "timestamp", "settings_revision", "version"]
)
async def test_corrupt_store_fails_closed_without_overwriting(hass, corruption):
    _, data = await start(hass)
    original = hass.data[DOMAIN].runtime.repository
    draft = await original.save(draft_payload(data))
    stored = deepcopy(original.data)
    if corruption == "enabled":
        stored["drafts"][draft["id"]]["profile"]["enabled"] = True
    elif corruption == "timestamp":
        stored["drafts"][draft["id"]]["updated_at"] = "invalid"
    elif corruption == "settings_revision":
        stored["settings"]["revision"] = True
    else:
        stored["schema_version"] = 2
    repository = DraftRepository(hass)
    with (
        patch.object(repository.store, "async_load", return_value=stored),
        patch.object(repository.store, "async_save") as save,
    ):
        with pytest.raises(RequestError) as error:
            await repository.async_load()
        assert error.value.status == 503
        save.assert_not_called()
    assert repository.data["drafts"] == {}
