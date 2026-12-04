"""Isolate the version-sensitive native panel and static asset APIs."""

from pathlib import Path

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import ConfigEntryError

from .const import (
    APP_ASSET_URL,
    ASSET_URL,
    DOMAIN,
    PANEL_PATH,
    PANEL_TAG,
    TITLE,
    VERSION,
)


async def async_prepare_assets(hass: HomeAssistant) -> None:
    """Register one exact public code asset, never a media directory."""
    asset = Path(__file__).parent / "frontend" / "ha-cem-panel.js"
    if not await hass.async_add_executor_job(asset.is_file):
        raise ConfigEntryError("Bundled frontend is missing; run the frontend build")
    # HA has no supported static-route unregister API. Keep this immutable,
    # non-sensitive route for the HTTP application's lifetime, including reloads.
    await hass.http.async_register_static_paths(
        [StaticPathConfig(ASSET_URL, str(asset), False)]
    )


async def async_register_panel(hass: HomeAssistant, *, app_mode: bool = False) -> None:
    """Create a native sidebar item; never overwrite another panel."""
    if frontend.async_panel_exists(hass, PANEL_PATH):
        raise ConfigEntryError("The ha-cem sidebar route is already registered")
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL_PATH,
        webcomponent_name=PANEL_TAG,
        sidebar_title=TITLE,
        sidebar_icon="mdi:cctv",
        module_url=f"{APP_ASSET_URL if app_mode else ASSET_URL}?v={VERSION}",
        embed_iframe=False,
        trust_external=False,
        require_admin=True,
        config_panel_domain=DOMAIN,
    )


@callback
def async_remove_panel(hass: HomeAssistant) -> None:
    """Remove only the panel owned by the active config entry."""
    frontend.async_remove_panel(hass, PANEL_PATH)
