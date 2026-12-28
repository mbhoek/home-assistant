# Home Assistant repository

## Scope and documentation

This repository contains reusable Home Assistant automation blueprints, dashboard cards and an integration, not a complete Home Assistant configuration. It is public.

**Public documentation (tracked)** explains the reusable parts to anyone:

- `README.md`: the overview and general setup notes.
- `blueprints/README.md`, `cards/README.md` and `custom_components/README.md`: the source of truth for installing, configuring and the expected behavior of each part. Update them together with the code.

**Private documentation (never commit)** describes one specific home. It lives only in `private/`, which Git ignores: private instructions (`CLAUDE.md`), how that house is set up (`house-notes.md`), Claude's notes (`claude-notes/`) and old snapshots (`archive/`). Read `private/house-notes.md`, when it exists, before changing the setup of the house, and keep it current. Ideas and to-dos are not kept in files at all, but in a to-do list in Home Assistant.

Never put personal information, room names, real entity or device IDs, routines, instance URLs, tokens, or other secrets in tracked files; use generic examples such as `media_player.office`. Do not add files from `private/` with `git add -f`, and do not skip the pre-commit check.

## Build, test, and lint

There are no repository-defined build, test, or lint commands or test suite. Blueprints and cards are standalone files; there is no single-test command.

## Working on this repository

- Ask before pushing. Read the diff first: the pre-commit check finds known words, not described routines.
- Keep the README of a part in step with its code, in the same change.
- A new blueprint input needs a default, so existing automations keep working. When an input is removed or renamed, say so under "Upgrading".
- After changing a card, increase `?v=` on its dashboard resource, or browsers keep the old version.
- After changing a blueprint, install the file from this repository and check that the new inputs are there. Spook's blueprint update can install an older, cached copy.
- The Frisky stream token is personal. Never put it in the repository, a log, an example or a speaker's favorites.

## Design rules

- **Jukebox:** all automation that belongs to the Jukebox card goes into the Jukebox blueprint, not into separate automations.
- **Task lights** are never part of Adaptive Lighting: they keep their own colour and brightness. Only Direct and Indirect lights follow it.
- **House modes:** keep what selects a mode apart from what a mode does. New behaviour is one more automation that triggers on House Mode.
- **Cards show the real state** and keep no logic of their own. No text that repeats what an icon, shape or colour already says, and controls keep their place when a card changes form.
- Use Home Assistant's standard cards where they can do the job; a custom card is for what they cannot show.

## Room lighting blueprint: architecture and conventions

- `blueprints/automation/room_lighting/room_lighting.yaml` implements the reusable **Room lighting** automation blueprint. Users import it into Home Assistant and create a separate automation for each room, supplying that room's entities and options. Keep room-specific entity IDs and configuration out of the blueprint.
- The blueprint divides its inputs into Lights, Buttons, Motion (including the manual override helper), and Adaptive Lighting & Night Mode sections. Preserve the input selectors, defaults, and optional-input behavior when changing these sections; optional entity selectors may be empty, and the templates normalize selectors before using entity lists.
- Lighting is organized into Direct, Indirect, and Task layers. A short press cycles the light modes (Indirect, Indirect + Direct, Indirect + Direct + Task, then Off; missing layers are skipped) and a long press switches the room off; there are no dim or dedicated off buttons. Motion turns on the first light mode. Keep those behaviors and their layer fallback consistent with `blueprints/README.md`.
- Triggers are routed by their `id` through the action `choose` branches. Shared template variables derive the room's available/on layers, button event type, lux eligibility, and override state. Prefer extending this existing flow over adding parallel or room-specific logic.
- Adaptive Lighting is responsible for brightness and color temperature. The blueprint only resets its manual-control state when the room turns off. Manual override prevents motion from switching off button-controlled lights and is cleared only on room-off (there is deliberately no timeout); preserve these lifecycle rules.
- Button event types vary by device, so use the configurable short-press and long-press event-type inputs rather than assuming a single remote's events.

## Private instructions

The line below loads the private instructions. In a copy of this repository without the `private/` folder, it does nothing.

@private/CLAUDE.md
