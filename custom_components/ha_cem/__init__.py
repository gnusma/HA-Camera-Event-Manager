"""HA Camera Event Manager: passive discovery and disabled profile drafts."""

from awesomeversion import AwesomeVersion
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import __version__ as HA_VERSION
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.typing import ConfigType

from .api import async_register_api
from .app_bridge import APP_ORIGINS, AppAssetView, AppLink, WorkerView
from .app_transport import BRIDGE_KEY
from .const import DOMAIN, MIN_HA_VERSION
from .models import IntegrationState
from .panel import async_prepare_assets, async_register_panel, async_remove_panel
from .runtime import Runtime

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Prepare process-lifetime routes once; entry setup controls availability."""
    if DOMAIN not in hass.data:
        await async_prepare_assets(hass)
        state = IntegrationState()
        async_register_api(hass, state)
        hass.http.register_view(AppAssetView(state))
        hass.http.register_view(WorkerView(state))
        hass.data[DOMAIN] = state
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Load exactly one panel without activating any monitoring."""
    if AwesomeVersion(HA_VERSION) < AwesomeVersion(MIN_HA_VERSION):
        raise ConfigEntryError(f"Home Assistant {MIN_HA_VERSION} or newer is required")
    state: IntegrationState = hass.data[DOMAIN]
    if state.active_entry_id == entry.entry_id:
        return True
    if state.active_entry_id is not None:
        raise ConfigEntryError("Only one Camera Event Manager entry is allowed")
    app_mode = entry.options.get("app_mode", False)
    source = entry.options.get("app_source", "local")
    key = entry.options.get("bridge_key", "")
    if app_mode and (not isinstance(key, str) or not BRIDGE_KEY.fullmatch(key)):
        raise ConfigEntryError("A valid App pairing key is required")
    if app_mode and (not isinstance(source, str) or source not in APP_ORIGINS):
        raise ConfigEntryError("A supported App source is required")
    runtime = None if app_mode else Runtime(hass)
    panel_registered = False
    try:
        if runtime is not None:
            await runtime.load()
        await async_register_panel(hass, app_mode=app_mode)
        panel_registered = True
        if runtime is not None:
            runtime.start()
    except Exception:
        if runtime is not None:
            await runtime.close()
        if panel_registered:
            async_remove_panel(hass)
        raise
    state.runtime = runtime
    state.app = AppLink(hass, key, source) if app_mode else None
    state.active_entry_id = entry.entry_id
    entry.async_on_unload(entry.add_update_listener(_reload_entry))
    return True


async def _reload_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Remove owned sidebar UI and deny API availability immediately."""
    state: IntegrationState = hass.data[DOMAIN]
    if state.active_entry_id == entry.entry_id:
        state.active_entry_id = None
        state.app = None
        if state.runtime:
            await state.runtime.close()
            state.runtime = None
        async_remove_panel(hass)
    return True
