"""Core 2026.10.4 fixture tests; not proof of actual browser/phone behavior."""

from unittest.mock import AsyncMock, patch

import pytest
from aiohttp import web
from homeassistant.components import frontend
from homeassistant.config_entries import SOURCE_USER
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.exceptions import ConfigEntryError
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.ha_cem import async_setup_entry
from custom_components.ha_cem.const import DOMAIN, PANEL_PATH


async def setup_entry(hass):
    """Use actual config-entry/dependency setup, without camera fixtures."""
    entry = MockConfigEntry(
        domain=DOMAIN, title="Camera Event Manager", unique_id=DOMAIN
    )
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


async def test_native_panel_reload_unload_and_readd(hass):
    entry = await setup_entry(hass)
    panel = hass.data[frontend.DATA_PANELS][PANEL_PATH]
    assert panel.component_name == "custom"
    assert panel.sidebar_title == "Camera Event Manager"
    assert panel.sidebar_icon == "mdi:cctv"
    assert panel.require_admin is True
    assert panel.config["_panel_custom"]["embed_iframe"] is False
    assert panel.config["_panel_custom"]["name"] == "ha-cem-panel"
    assert await async_setup_entry(hass, entry)  # idempotent same-entry call
    for _ in range(3):
        assert await hass.config_entries.async_reload(entry.entry_id)
        assert list(hass.data[frontend.DATA_PANELS]).count(PANEL_PATH) == 1
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert not frontend.async_panel_exists(hass, PANEL_PATH)
    assert await hass.config_entries.async_setup(entry.entry_id)
    assert frontend.async_panel_exists(hass, PANEL_PATH)


async def test_second_entry_and_route_collision_are_not_overwritten(hass):
    import pytest

    entry = await setup_entry(hass)
    other = MockConfigEntry(domain=DOMAIN)
    with pytest.raises(ConfigEntryError):
        await async_setup_entry(hass, other)
    assert await hass.config_entries.async_unload(entry.entry_id)
    frontend.async_register_built_in_panel(hass, "map", frontend_url_path=PANEL_PATH)
    with pytest.raises(ConfigEntryError):
        await async_setup_entry(hass, entry)
    assert hass.data[frontend.DATA_PANELS][PANEL_PATH].component_name == "map"


async def test_user_flow_is_gui_only_and_singleton(hass):
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    assert result["type"] is FlowResultType.FORM
    with patch("custom_components.ha_cem.async_setup_entry", return_value=True):
        result = await hass.config_entries.flow.async_configure(result["flow_id"], {})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["data"] == {}
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] in {"already_configured", "single_instance_allowed"}


async def test_status_admin_and_unloaded(hass, hass_client):
    entry = await setup_entry(hass)
    client = await hass_client()
    response = await client.get("/api/ha_cem/status")
    assert response.status == 200
    status = await response.json()
    assert status["schema_version"] == 1
    assert status["milestone"] == "M6"
    assert status["monitoring_available"] is True
    assert status["capabilities"]["disabled_drafts"] is True
    assert status["capabilities"]["activation"] is True
    assert await hass.config_entries.async_unload(entry.entry_id)
    response = await client.get("/api/ha_cem/status")
    assert response.status == 503
    assert (await response.json())["code"] == "not_loaded"


async def test_status_denies_non_admin(hass, hass_client, hass_read_only_access_token):
    await setup_entry(hass)
    client = await hass_client(hass_read_only_access_token)
    assert (await client.get("/api/ha_cem/status")).status in {401, 403}


async def test_status_denies_anonymous(hass, hass_client_no_auth):
    await setup_entry(hass)
    client = await hass_client_no_auth()
    assert (await client.get("/api/ha_cem/status")).status == 401


async def test_native_panel_is_filtered_server_side(
    hass, hass_ws_client, hass_read_only_access_token
):
    await setup_entry(hass)
    admin = await hass_ws_client()
    await admin.send_json({"id": 1, "type": "get_panels"})
    assert PANEL_PATH in (await admin.receive_json())["result"]
    reader = await hass_ws_client(access_token=hass_read_only_access_token)
    await reader.send_json({"id": 1, "type": "get_panels"})
    assert PANEL_PATH not in (await reader.receive_json())["result"]


@pytest.mark.parametrize(
    ("source", "origin"),
    [
        (None, "http://local-ha-cem:8099"),
        ("github", "http://cf7ccc1f-ha-cem:8099"),
    ],
)
async def test_app_mode_has_no_native_runtime_and_keeps_admin_boundary(
    hass, hass_client, hass_read_only_access_token, source, origin
):
    options = {"app_mode": True, "bridge_key": "a" * 64}
    if source:
        options["app_source"] = source
    entry = MockConfigEntry(
        domain=DOMAIN,
        unique_id=DOMAIN,
        options=options,
    )
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    state = hass.data[DOMAIN]
    assert state.runtime is None
    assert state.app is not None
    assert state.app.origin == origin
    reader = await hass_client(hass_read_only_access_token)
    admin = await hass_client()
    with patch.object(state.app, "relay", new=AsyncMock()) as relay:
        relay.return_value = web.json_response({"deployment": "haos_app"})
        assert (await reader.get("/api/ha_cem/status")).status in {401, 403}
        relay.assert_not_called()
        assert await (await admin.get("/api/ha_cem/status")).json() == {
            "deployment": "haos_app"
        }
        relay.assert_awaited_once()
    for key, status in (("b" * 64, 403), ("a" * 64, 200)):
        response = await admin.post(
            "/api/ha_cem_bridge/ping", json={"key": key, "arguments": {}}
        )
        assert response.status == status
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert state.app is None
    assert (await admin.get("/api/ha_cem/status")).status == 503
