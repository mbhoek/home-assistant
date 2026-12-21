"""Constants for Frisky Radio."""

DOMAIN = "frisky"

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
