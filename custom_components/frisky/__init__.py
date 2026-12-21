"""Frisky Radio: its channels as a folder in the media browser."""

import logging
from pathlib import Path

import aiohttp

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from .const import LOGO_URL, TIMEOUT

_LOGGER = logging.getLogger(__name__)
ICON = Path(__file__).parent / "brand" / "icon.png"
PNG_HEADER = b"\x89PNG\r\n\x1a\n"


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Set up Frisky Radio; media_source.py does the work."""
    entry.async_create_background_task(hass, _async_fetch_logo(hass), "frisky logo")
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload Frisky Radio."""
    return True


async def _async_fetch_logo(hass: HomeAssistant) -> None:
    """Replace our own icon by the logo from frisky.fm.

    The logo is not ours to publish, and Home Assistant only shows the logo of
    a media source from a file. Our own icon stays when this fails.
    """
    try:
        async with async_get_clientsession(hass).get(
            LOGO_URL, timeout=TIMEOUT
        ) as response:
            response.raise_for_status()
            logo = await response.read()
        if logo.startswith(PNG_HEADER):
            await hass.async_add_executor_job(ICON.write_bytes, logo)
    except (aiohttp.ClientError, TimeoutError, OSError) as err:
        _LOGGER.debug("Could not fetch the logo: %s", err)
