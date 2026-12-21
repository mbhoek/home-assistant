"""Constants for Frisky Radio."""

import aiohttp

DOMAIN = "frisky"

API_URL = "https://api.frisky.fm/v3"
LOGO_URL = "https://frisky.fm/images/icons/icon-192x192.png"
TIMEOUT = aiohttp.ClientTimeout(total=5)

CHANNELS = {
    "frisky": "Frisky",
    "chill": "Chill",
    "deep": "Deep",
    "classics": "Classics",
}


def stream_path(channel: str, token: str | None) -> str:
    """Return the stream address without its scheme.

    High quality needs the personal token, low quality is open to everyone.
    """
    host = f"stream.{channel}.friskyradio.com"
    return f"{host}/mp3_high?token={token}" if token else f"{host}/mp3_low"
