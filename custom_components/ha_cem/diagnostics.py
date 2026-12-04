"""Minimal diagnostics with no config, device, user or network identifiers."""

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant

from .const import DOMAIN, MILESTONE, VERSION
from .models import IntegrationState


async def async_get_config_entry_diagnostics(
    hass: HomeAssistant, entry: ConfigEntry
) -> dict[str, str | bool | int]:
    """HA's diagnostics endpoint provides admin authorization."""
    state: IntegrationState | None = hass.data.get(DOMAIN)
    return {
        "integration_version": VERSION,
        "milestone": MILESTONE,
        "monitored_health_entities": len(state.runtime.health.tracks)
        if state and state.runtime
        else 0,
        "disabled_drafts": len(state.runtime.repository.data["drafts"])
        if state and state.runtime
        else 0,
        "loaded": state is not None and state.active_entry_id == entry.entry_id,
        "evaluation_rules": len(state.runtime.observation.evaluators)
        if state and state.runtime
        else 0,
        "monitoring_available": state is not None and state.runtime is not None,
    }
