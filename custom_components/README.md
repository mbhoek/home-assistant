# Integrations

## Frisky Radio

Adds a **Frisky** folder to the media browser with the four
[FRISKY](https://frisky.fm) channels: Frisky, Chill, Deep and Classics. Made
for Sonos speakers, which need a special address for endless streams; other
players get a normal one. Not made or endorsed by FRISKY.

To install, add this repository to the marketplace as a custom repository of
the type **Integration**, install **Frisky Radio** and restart Home Assistant.
Then add **Frisky Radio** under **Settings > Devices & services**.

It asks for one of your personal stream addresses, which FRISKY Premium
members find under **Settings > External Players** on frisky.fm. Leave the
field empty for the free streams in lower quality. To replace the address
later, choose **Reconfigure** on the integration.

The address contains a personal token. It is stored in Home Assistant and sent
to FRISKY and to the player you start a channel on.

The logo in `custom_components/frisky/brand` belongs to FRISKY and is only used
to recognise the folder.
