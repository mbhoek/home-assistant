"""Show the Frisky channels in the media browser."""

import asyncio
from typing import Any

import aiohttp

from homeassistant.components.media_player import BrowseError, MediaClass, MediaType
from homeassistant.components.media_source import (
    BrowseMediaSource,
    MediaSource,
    MediaSourceItem,
    PlayMedia,
    Unresolvable,
)
from homeassistant.config_entries import ConfigEntryState
from homeassistant.const import CONF_TOKEN
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from .const import API_URL, CHANNELS, DOMAIN, TIMEOUT, stream_path

MIME_TYPE = "audio/mpeg"


async def async_get_media_source(hass: HomeAssistant) -> "FriskyMediaSource":
    """Set up the Frisky media source."""
    return FriskyMediaSource(hass)


class FriskyMediaSource(MediaSource):
    """Provide the Frisky channels as media."""

    name = "Frisky"

    def __init__(self, hass: HomeAssistant) -> None:
        """Initialize the media source."""
        super().__init__(DOMAIN)
        self.hass = hass

    async def async_resolve_media(self, item: MediaSourceItem) -> PlayMedia:
        """Return the stream address of a channel."""
        entries = self.hass.config_entries.async_entries(DOMAIN)
        if not entries or entries[0].state is not ConfigEntryState.LOADED:
            raise Unresolvable("Frisky Radio is not set up")
        if item.identifier not in CHANNELS:
            raise Unresolvable(f"Unknown Frisky channel: {item.identifier}")

        path = stream_path(item.identifier, entries[0].data.get(CONF_TOKEN))
        if self._is_sonos(item.target_media_player):
            # Sonos only plays endless streams with its own radio prefix. Without
            # a MIME type it is sent as a station instead of as a track.
            return PlayMedia(f"x-rincon-mp3radio://{path}", None)
        return PlayMedia(f"https://{path}", MIME_TYPE)

    async def async_browse_media(self, item: MediaSourceItem) -> BrowseMediaSource:
        """Return the folder with all channels."""
        if item.identifier:
            raise BrowseError(f"Unknown Frisky folder: {item.identifier}")

        playing = await self._async_playing()
        return BrowseMediaSource(
            domain=DOMAIN,
            identifier=None,
            media_class=MediaClass.CHANNEL,
            media_content_type=MediaType.MUSIC,
            title=self.name,
            can_play=False,
            can_expand=True,
            children_media_class=MediaClass.MUSIC,
            children=[
                BrowseMediaSource(
                    domain=DOMAIN,
                    identifier=channel,
                    media_class=MediaClass.MUSIC,
                    media_content_type=MIME_TYPE,
                    title=" · ".join(filter(None, (title, playing[channel][0]))),
                    can_play=True,
                    can_expand=False,
                    thumbnail=playing[channel][1],
                )
                for channel, title in CHANNELS.items()
            ],
        )

    async def _async_playing(self) -> dict[str, tuple[str | None, str | None]]:
        """Return the show and cover that each channel plays now.

        This is what the FRISKY site itself uses, without any documentation. The
        channels must stay playable when it changes or does not answer.
        """
        stations = await self._async_get("stations")

        async def playing(channel: str) -> tuple[str | None, str | None]:
            try:
                mix = stations[channel]["mix"]
                show = str(mix["title"]).split(" - ")[0]
                episode_id = int(mix["episode_id"]["id"])
            except (KeyError, TypeError, ValueError):
                return None, None
            episode = await self._async_get(f"episodes/{episode_id}")
            try:
                cover = episode["album_art"]["url"]
            except (KeyError, TypeError):
                return show, None
            return show, cover if str(cover).startswith("https://") else None

        return dict(
            zip(CHANNELS, await asyncio.gather(*map(playing, CHANNELS)), strict=True)
        )

    async def _async_get(self, path: str) -> Any:
        """Return an answer of the FRISKY site, or None without one."""
        try:
            async with async_get_clientsession(self.hass).get(
                f"{API_URL}/{path}", timeout=TIMEOUT
            ) as response:
                response.raise_for_status()
                return await response.json()
        except (aiohttp.ClientError, TimeoutError, ValueError):
            return None

    def _is_sonos(self, entity_id: str | None) -> bool:
        """Return whether the media is for a Sonos speaker."""
        if entity_id is None:
            return False
        entity = er.async_get(self.hass).async_get(entity_id)
        return entity is not None and entity.platform == "sonos"
