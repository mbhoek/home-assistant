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

## Made with AI

Most of this repository was written with heavy use of AI assistants, mainly
Claude Code and GitHub Copilot CLI: the blueprints, the dashboard cards, the
documentation and the changes to the Home Assistant setup itself. I decided
what to build and how it should behave, and tested the results in my own home,
but much of the code and text was generated. Review it before you use it in
your own setup.
