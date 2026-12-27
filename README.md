# HomeAssistant

Stuff for my Home Assistant.

- [Blueprints](blueprints/README.md): reusable automations, such as layered room lighting with buttons and motion, and Party Mode for Sonos speakers.
- [Dashboard cards](cards/README.md): custom cards for room lighting, for what is playing and for energy use.
- [Integrations](custom_components/README.md): FRISKY Radio in the media browser.
- [Tap Dial](blueprints/README.md#tap-dial-automationtap_dialtap_dialyaml): a Hue Tap Dial for the light in the whole house and the music.
- [House modes](blueprints/README.md#house-modes): helper-driven home states, starting with Night Mode.

## Home Assistant MCP

The Home Assistant MCP server is provided by your Copilot environment; this
repository does not contain an MCP server configuration. Start Copilot CLI
from this repository and run `/mcp` to check the server connection. Configure
or update the server and its credentials in your Copilot client's private MCP
settings, not in tracked repository files.

## Spook plugin for Claude Code

The [Spook](https://spook.boo/assistants) plugin gives Claude Code reference
documentation for the Spook integration: its actions, triggers, conditions and
repairs. This project enables it in `.claude/settings.json`. To install it, run
these in Claude Code from this repository:

```text
/plugin marketplace add frenck/spook
/plugin install spook@spook
/reload-plugins
```

Choose project scope if asked.

The plugin adds no tools of its own. Spook's MCP tools come from Home Assistant:
they need the Spook integration, Home Assistant 2026.11 or later, an
administrator account, and an MCP server that serves the **Home Assistant** API.

## Stream Deck +

Notes from setting up a Stream Deck + with the
[Home Assistant plugin](https://github.com/cgiesche/streamdeck-homeassistant)
(3.9). The profile itself is not in this repository.

- Room keys press the same `input_button` helper as the dashboard, so the
  [room lighting](blueprints/README.md) blueprint decides what happens.
- The plugin fills in `{{ }}` in the service data itself. Put a template for
  Home Assistant between `{% raw %}` and `{% endraw %}`.
- `rotationPercent` runs from 0 to 100, but `volume_level` from 0 to 1. Use
  `ticks` for a volume dial, here with 5% per click:

```text
{"volume_level": "{% raw %}{{ [[(state_attr('media_player.example', 'volume_level') | float(0)) + ({% endraw %}{{ ticks }}{% raw %} * 0.05), 0] | max, 1] | min }}{% endraw %}"}
```

## Samsung Frame TV and Apple TV

Notes from a 2022 Frame with the
[SamsungTV Smart](https://github.com/TheFab21/ha-samsungtv-smart) integration
(9.20.4), local only, with IP Control paired.

- Art mode and off are two switches: turn on the Art mode switch for art, turn
  off the power switch to really turn the TV off.
- The HDMI inputs were not listed by themselves. Add them under **Configure**,
  **Show Advanced Options**, **Source list**, for example `Console: IP_HDMI4`.
  The TV refuses an input with nothing connected to it.
- Reload the integration after renaming its entities. Until then the power,
  source and remote entities can stay unavailable.
- The "Brightness sensor" setting appears to be the TV's Night Mode, which turns
  the TV off in a dark room. Art mode also dimmed by itself with it off.

For the Apple TV integration:

- Check the model when you add it. A Sonos speaker with AirPlay can be offered
  too, under the same room name, and then only ever says "idle".
- It reports the app that is playing something, not the app on the screen.
- With the sound on a soundbar, use the volume of the soundbar instead.

## Made with AI

Most of this repository was written with heavy use of AI assistants, mainly
Claude Code and GitHub Copilot CLI: the blueprints, the dashboard cards, the
documentation and the changes to the Home Assistant setup itself. I decided
what to build and how it should behave, and tested the results in my own home,
but much of the code and text was generated. Review it before you use it in
your own setup.
