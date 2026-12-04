"""HA Camera Event Manager: passive discovery and disabled profile drafts."""

from awesomeversion import AwesomeVersion
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import __version__ as HA_VERSION
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.typing import ConfigType

from .api import async_register_api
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
    runtime = Runtime(hass)
    panel_registered = False
    try:
        await runtime.load()
        await async_register_panel(hass)
        panel_registered = True
        runtime.start()
    except Exception:
        await runtime.close()
        if panel_registered:
            async_remove_panel(hass)
        raise
    state.runtime = runtime
    state.active_entry_id = entry.entry_id
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Remove owned sidebar UI and deny API availability immediately."""
    state: IntegrationState = hass.data[DOMAIN]
    if state.active_entry_id == entry.entry_id:
        state.active_entry_id = None
        if state.runtime:
            await state.runtime.close()
            state.runtime = None
        async_remove_panel(hass)
    return True
