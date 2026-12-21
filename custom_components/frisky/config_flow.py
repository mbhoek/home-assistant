"""Set up Frisky Radio from the UI."""

import re
from typing import Any

import aiohttp
import voluptuous as vol

from homeassistant.config_entries import (
    SOURCE_RECONFIGURE,
    ConfigFlow,
    ConfigFlowResult,
)
from homeassistant.const import CONF_TOKEN
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.selector import (
    TextSelector,
    TextSelectorConfig,
    TextSelectorType,
)

from .const import DOMAIN, stream_path

SCHEMA = vol.Schema(
    {
        vol.Optional(CONF_TOKEN): TextSelector(
            TextSelectorConfig(type=TextSelectorType.PASSWORD)
        )
    }
)


def parse_token(value: str) -> str | None:
    """Return the token from a token or a complete stream address."""
    value = value.strip()
    if match := re.search(r"[?&]token=([^&\s]+)", value):
        value = match[1]
    return value if re.fullmatch(r"[A-Za-z0-9_-]+", value) else None


class FriskyConfigFlow(ConfigFlow, domain=DOMAIN):
    """Ask for the personal stream token."""

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Set up, or replace the token."""
        errors: dict[str, str] = {}
        if user_input is not None:
            data: dict[str, str] = {}
            if value := user_input.get(CONF_TOKEN, "").strip():
                if (token := parse_token(value)) is None:
                    errors["base"] = "invalid_auth"
                elif error := await self._async_check(token):
                    errors["base"] = error
                else:
                    data[CONF_TOKEN] = token
            if not errors:
                if self.source == SOURCE_RECONFIGURE:
                    return self.async_update_reload_and_abort(
                        self._get_reconfigure_entry(), data=data
                    )
                return self.async_create_entry(title="Frisky Radio", data=data)

        step_id = "reconfigure" if self.source == SOURCE_RECONFIGURE else "user"
        return self.async_show_form(step_id=step_id, data_schema=SCHEMA, errors=errors)

    async def async_step_reconfigure(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Replace the token."""
        return await self.async_step_user(user_input)

    async def _async_check(self, token: str) -> str | None:
        """Return the error for a token, or None when it works."""
        try:
            async with async_get_clientsession(self.hass).get(
                f"https://{stream_path('frisky', token)}",
                timeout=aiohttp.ClientTimeout(total=10),
            ) as response:
                if response.status in (401, 403):
                    return "invalid_auth"
                return None if response.status == 200 else "cannot_connect"
        except (aiohttp.ClientError, TimeoutError):
            return "cannot_connect"
