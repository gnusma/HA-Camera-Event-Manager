"""GUI-only singleton setup; no credentials or storage paths collected in M0."""

from typing import Any

import probatio
from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    OptionsFlow,
)
from homeassistant.core import callback
from homeassistant.helpers.selector import (
    SelectOptionDict,
    SelectSelector,
    SelectSelectorConfig,
    TextSelector,
    TextSelectorConfig,
    TextSelectorType,
)

from .app_transport import BRIDGE_KEY
from .const import DOMAIN, TITLE


class HaCemConfigFlow(ConfigFlow, domain=DOMAIN):
    """Create a single versioned foundation entry."""

    VERSION = 1
    MINOR_VERSION = 1

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return AppOptionsFlow()

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Confirm admin setup through HA's authenticated config flow API."""
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()
        if user_input is not None:
            return self.async_create_entry(title=TITLE, data={})
        return self.async_show_form(step_id="user", data_schema=probatio.Schema({}))


class AppOptionsFlow(OptionsFlow):
    """Switch the native entry between its local runtime and a paired App."""

    async def async_step_init(self, user_input: dict | None = None):
        errors = {}
        source = self.config_entry.options.get("app_source") or (
            "local" if self.config_entry.options.get("app_mode") else "github"
        )
        if user_input is not None:
            key = user_input.get("bridge_key", "") or self.config_entry.options.get(
                "bridge_key", ""
            )
            if user_input["app_mode"] and not BRIDGE_KEY.fullmatch(key):
                errors["bridge_key"] = "invalid_key"
            else:
                return self.async_create_entry(
                    data={
                        "app_mode": user_input["app_mode"],
                        "app_source": user_input.get("app_source", source),
                        "bridge_key": key,
                    }
                )
        return self.async_show_form(
            step_id="init",
            errors=errors,
            data_schema=probatio.Schema(
                {
                    probatio.Required(
                        "app_mode",
                        default=self.config_entry.options.get("app_mode", False),
                    ): bool,
                    probatio.Optional("app_source", default=source): SelectSelector(
                        SelectSelectorConfig(
                            options=[
                                SelectOptionDict(
                                    value="github", label="GitHub App Store repository"
                                ),
                                SelectOptionDict(
                                    value="local", label="Local apps folder"
                                ),
                            ]
                        )
                    ),
                    probatio.Optional("bridge_key"): TextSelector(
                        TextSelectorConfig(type=TextSelectorType.PASSWORD)
                    ),
                }
            ),
        )
