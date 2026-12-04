"""M2 deterministic replay, atomic rule revisions and real HA event routing."""

from datetime import UTC, datetime, timedelta
from unittest.mock import patch

import pytest
from homeassistant.core import CoreState
from homeassistant.helpers import entity_registry as er

from custom_components.ha_cem.const import DOMAIN
from custom_components.ha_cem.discovery import snapshot
from custom_components.ha_cem.rules import Evaluator, Signal, compile_rule
from custom_components.ha_cem.schema import PROFILE
from tests.ha.test_m1 import draft_payload, reference, start


def rule_payload(data, *, kind="state", **fields):
    payload = draft_payload(data)
    profile = payload["profile"]
    profile["triggers"] = {
        "items": [
            {
                "ref": reference(data["rows"]["external_door"]),
                "kind": kind,
                "from_value": "false",
                "to_value": "true",
                **fields,
            }
        ],
    }
    profile["conditions"] = {"cooldown": 0, "camera_cooldown": 0, "debounce": 0}
    return payload


def compile_test(hass, profile):
    catalog = {row["id"]: row for row in snapshot(hass)["entities"]}
    rule, errors, _ = compile_rule(PROFILE(profile), catalog)
    assert not errors, errors
    return Evaluator(rule)


@pytest.mark.parametrize(
    ("kind", "fields", "before", "after", "old", "new", "row"),
    [
        ("state", {}, "false", "true", {}, {}, "external_door"),
        ("numeric", {"threshold": "10"}, "10", "10.1", {}, {}, "external_door"),
        (
            "attribute",
            {"attribute": "armed"},
            "ok",
            "ok",
            {"armed": False},
            {"armed": True},
            "external_door",
        ),
        (
            "event",
            {"to_value": "press"},
            "previous",
            "new",
            {"event_type": "press"},
            {"event_type": "press"},
            "gate_event",
        ),
        ("bus", {"event_type": "example_signal"}, None, None, {}, {}, "external_door"),
    ],
)
async def test_transition_types(hass, kind, fields, before, after, old, new, row):
    _, data = await start(hass)
    payload = rule_payload(data, kind=kind, **fields)
    payload["profile"]["triggers"]["items"][0]["ref"] = reference(data["rows"][row])
    evaluator = compile_test(hass, payload["profile"])
    source = next(iter(evaluator.by_source))
    result = evaluator.signal(
        Signal(source, before, after, old, new), 1, datetime.now(UTC), lambda _: None
    )
    assert result[0]["status"] == "matched"
    assert result[0]["camera_ids"] == [payload["profile"]["primary_camera_id"]]


async def test_replay_correlates_simultaneous_signals_and_maps_both_cameras(
    hass, hass_client
):
    _, data = await start(hass)
    client = await hass_client()
    profile = rule_payload(data)["profile"]
    yard = reference(data["rows"]["yard"])
    profile["cameras"].append({"ref": yard, "capture": yard, "live": yard})
    first = profile["triggers"]["items"][0]
    first["camera_ids"] = [profile["primary_camera_id"]]
    profile["triggers"] = {
        "mode": "ALL",
        "window": 2,
        "mapping": "explicit",
        "items": [
            first,
            {"kind": "bus", "event_type": "example_signal", "camera_ids": [yard["id"]]},
        ],
    }
    profile["conditions"].update(cooldown=10, camera_cooldown=5)
    samples = [
        {"trigger": 1, "at": 0, "before": "false", "after": "true"},
        {"trigger": 2, "at": 3},
        {"trigger": 1, "at": 3, "before": "false", "after": "true"},
        {"trigger": 2, "at": 4},
        {"trigger": 1, "at": 4, "before": "false", "after": "true"},
    ]
    with patch.object(type(hass.services), "async_call", autospec=True) as dispatch:
        response = await client.post(
            "/api/ha_cem/simulate", json={"profile": profile, "signals": samples}
        )
        dispatch.assert_not_called()
    assert response.status == 200
    result = await response.json()
    assert result["simulated"] is True
    assert [row["status"] for row in result["results"]] == [
        "awaiting_correlation",
        "awaiting_correlation",
        "matched",
        "awaiting_correlation",
        "rule_cooldown",
    ]
    assert len(result["results"][2]["sources"]) == 2
    assert set(result["results"][2]["camera_ids"]) == {
        first["camera_ids"][0],
        yard["id"],
    }
    assert not hass.data[DOMAIN].runtime.observation.recent
    assert data["counters"]["service_calls"] == 0


async def test_duration_recovery_condition_schedule_and_camera_cooldown(hass):
    _, data = await start(hass)
    payload = rule_payload(data, duration=2)
    profile = payload["profile"]
    condition = reference(data["rows"]["external_door"])
    profile["conditions"].update(
        start="23:00",
        end="02:00",
        days=[0],
        debounce=10,
        camera_cooldown=30,
        entities=[condition],
        states={condition["id"]: "true"},
    )
    evaluator = compile_test(hass, profile)
    tuesday = datetime(2026, 12, 1, 0, 0, tzinfo=UTC)
    source = condition["entity_id"]
    state = lambda _: "true"  # noqa: E731
    assert not evaluator.signal(Signal(source, None, "true"), 0, tuesday, state)
    assert not evaluator.signal(
        Signal(source, "unavailable", "true"), 1, tuesday, state
    )
    onset = Signal(source, "false", "true")
    assert evaluator.signal(onset, 2, tuesday, state)[0]["status"] == "duration_pending"
    dropped = evaluator.signal(Signal(source, "true", "false"), 3, tuesday, state)
    assert dropped[0]["status"] == "duration_cancelled"
    assert not evaluator.advance(4, tuesday, state)
    evaluator.signal(onset, 4, tuesday, state)
    assert evaluator.advance(6, tuesday, state)[0]["status"] == "matched"
    evaluator.signal(onset, 7, tuesday, state)
    assert evaluator.advance(9, tuesday, state)[0]["status"] == "debounced"
    evaluator.signal(onset, 20, tuesday, state)
    assert evaluator.advance(22, tuesday, state)[0]["status"] == "camera_cooldown"
    evaluator.signal(onset, 40, tuesday, state)
    blocked = evaluator.advance(42, tuesday, lambda _: "unavailable")[0]
    assert blocked["status"] == "conditions_blocked"
    evaluator.signal(onset, 55, tuesday, state)
    after_window = evaluator.advance(57, tuesday + timedelta(hours=4), state)
    assert after_window[0]["status"] == "conditions_blocked"


async def save_draft(client, payload):
    response = await client.post("/api/ha_cem/drafts", json=payload)
    assert response.status == 200
    return (await response.json())["draft"]


async def rules(client):
    response = await client.get("/api/ha_cem/rules")
    assert response.status == 200
    return await response.json()


async def test_commit_conflicts_failed_saves_staged_edits_and_restore(
    hass, hass_client
):
    _, data = await start(hass)
    client = await hass_client()
    original = await save_draft(client, rule_payload(data))
    key = original["id"]
    change = {
        "id": key,
        "revision": 0,
        "draft_revision": 1,
        "operation": "apply",
        "mode": "evaluate",
        "confirmed": True,
    }
    assert (
        await client.post("/api/ha_cem/rules", json=change | {"confirmed": False})
    ).status == 400
    assert (await client.post("/api/ha_cem/rules", json=change)).status == 200
    assert (await client.post("/api/ha_cem/rules", json=change)).status == 409
    await save_draft(
        client,
        {"id": key, "revision": 1, "profile": original["profile"] | {"triggers": {}}},
    )
    invalid = change | {"revision": 1, "draft_revision": 2}
    assert (await client.post("/api/ha_cem/rules", json=invalid)).status == 422
    assert (await rules(client))["rules"][0]["revision"] == 1
    latest = await save_draft(
        client,
        {
            "id": key,
            "revision": 2,
            "profile": original["profile"] | {"name": "Synthetic revised rule"},
        },
    )
    repository = hass.data[DOMAIN].runtime.repository
    changed = change | {"revision": 1, "draft_revision": latest["revision"]}
    with patch.object(repository.store, "async_save", side_effect=OSError):
        assert (await client.post("/api/ha_cem/rules", json=changed)).status == 503
    assert (await rules(client))["rules"][0]["revision"] == 1
    assert (await client.post("/api/ha_cem/rules", json=changed)).status == 200
    restored = change | {"revision": 2, "operation": "restore", "mode": "disabled"}
    assert (await client.post("/api/ha_cem/rules", json=restored)).status == 200
    row = (await rules(client))["rules"][0]
    assert (row["mode"], row["name"], row["draft_revision"]) == (
        "disabled",
        original["profile"]["name"],
        1,
    )
    assert repository.get(key)["revision"] == 3


async def test_live_rules_rename_removal_maintenance_reload_and_unload(
    hass, hass_client
):
    entry, data = await start(hass)
    hass.state = CoreState.running
    client = await hass_client()
    payload = rule_payload(data)
    payload["profile"]["triggers"]["items"].append(
        {"kind": "bus", "event_type": "example_signal"}
    )
    draft = await save_draft(client, payload)
    command = {
        "id": draft["id"],
        "revision": 0,
        "draft_revision": 1,
        "operation": "apply",
        "mode": "evaluate",
        "confirmed": True,
    }
    assert (await client.post("/api/ha_cem/rules", json=command)).status == 200
    observer = hass.data[DOMAIN].runtime.observation
    assert list(observer.subscriptions) == ["example_signal"]
    hass.bus.async_fire("example_signal", {"secret": "synthetic-private-value"})
    await hass.async_block_till_done()
    assert len(observer.recent) == 1
    assert "synthetic-private-value" not in repr(observer.recent)
    registry = er.async_get(hass)
    old = data["rows"]["external_door"].entity_id
    new = "binary_sensor.example_m2_renamed_door"
    registry.async_update_entity(old, new_entity_id=new)
    hass.states.async_set(new, "false")
    await hass.async_block_till_done()
    hass.states.async_set(new, "true")
    await hass.async_block_till_done()
    assert len(observer.recent) == 2
    assert observer.recent[0]["sources"][0]["source"] == new
    assert await hass.config_entries.async_reload(entry.entry_id)
    assert not observer.subscriptions and observer.timer is None
    new_observer = hass.data[DOMAIN].runtime.observation
    hass.bus.async_fire("example_signal")
    await hass.async_block_till_done()
    assert len(new_observer.recent) == 1
    registry.async_remove(new)
    await hass.async_block_till_done()
    assert not new_observer.subscriptions
    assert (await rules(client))["rules"][0]["status"] == "references_unavailable"
    maintenance = command | {"revision": 1, "operation": "mode", "mode": "maintenance"}
    assert (await client.post("/api/ha_cem/rules", json=maintenance)).status == 200
    assert (await rules(client))["rules"][0]["mode"] == "maintenance"
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert not new_observer.subscriptions and new_observer.timer is None
    assert data["counters"]["service_calls"] == 0


async def test_library_crud_authentication_and_revision(
    hass, hass_client, hass_read_only_access_token
):
    _, data = await start(hass)
    client = await hass_client()
    reader = await hass_client(hass_read_only_access_token)
    for path in ("library", "rules", "simulate"):
        assert (await reader.post(f"/api/ha_cem/{path}", json={})).status in {401, 403}
    payload = rule_payload(data)["profile"]
    for kind, value in (
        ("camera", payload["cameras"][0]),
        ("recipient", payload["notifications"]),
    ):
        new = {"kind": kind, "name": f"Synthetic {kind}", "value": value}
        response = await client.post("/api/ha_cem/library", json=new)
        assert response.status == 200
        item = (await response.json())["item"]
        response = await client.post(
            "/api/ha_cem/library", json=item | {"name": "Synthetic updated"}
        )
        assert (await response.json())["item"]["revision"] == 2
        delete = {"id": item["id"], "revision": 1}
        assert (await client.delete("/api/ha_cem/library", json=delete)).status == 409
        assert (
            await client.delete("/api/ha_cem/library", json=delete | {"revision": 2})
        ).status == 200
    assert not (await (await client.get("/api/ha_cem/library")).json())["items"]


async def test_overlap_uses_committed_snapshot_and_related_mapping(hass, hass_client):
    _, data = await start(hass)
    client = await hass_client()
    payload = rule_payload(data)
    profile = payload["profile"]
    profile["triggers"]["mapping"] = "related"
    profile["triggers"]["items"][0]["ref"] = reference(data["rows"]["gate_sensor"])
    yard = reference(data["rows"]["yard"])
    profile["cameras"].append({"ref": yard, "capture": yard, "live": yard})
    draft = await save_draft(client, payload)
    latest = {
        "id": draft["id"],
        "revision": 0,
        "draft_revision": 1,
        "operation": "apply",
        "mode": "evaluate",
        "confirmed": True,
    }
    assert (await client.post("/api/ha_cem/rules", json=latest)).status == 200
    await save_draft(client, {"id": draft["id"], "revision": 1, "profile": {}})
    response = await client.post("/api/ha_cem/validate", json={"profile": profile})
    assert response.status == 200
    assert any(
        "committed rule selects the same camera" in warning
        for warning in (await response.json())["warnings"]
    )
    replay = await client.post(
        "/api/ha_cem/simulate",
        json={
            "profile": profile,
            "signals": [{"trigger": 1, "before": "false", "after": "true"}],
        },
    )
    assert (await replay.json())["results"][0]["camera_ids"] == [
        profile["primary_camera_id"]
    ]
