"""Explicit disposable-only fixture setup."""

from homeassistant.config_entries import ConfigFlow


class FixtureFlow(ConfigFlow, domain="ha_cem_fixture"):
    VERSION = 1

    async def async_step_user(self, user_input=None):
        await self.async_set_unique_id("ha_cem_fixture")
        self._abort_if_unique_id_configured()
        return self.async_create_entry(title="Synthetic registry fixtures", data={})
