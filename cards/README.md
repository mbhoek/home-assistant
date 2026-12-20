# Dashboard cards

## Room lighting card (`room-lighting-card.js`)

Companion to the [room lighting blueprint](../blueprints/README.md#room-lighting-automationroom_lightingroom_lightingyaml). One card per room that shows which light layers are on (for example *Indirect + Direct*).

- **Tap the card:** next light mode, the same as a short press on the Hue button.
- **Tap the power button:** room off.

### Install

1. Copy `room-lighting-card.js` to `/config/www/` in Home Assistant. If the `www` folder is new, restart Home Assistant.
2. Add `/local/room-lighting-card.js?v=1` as a *JavaScript module* under *Settings → Dashboards → ⋮ → Resources*. Increase the number after each update, so browsers and the app load the new version.

### Configuration

```yaml
type: custom:room-lighting-card
name: Office
button: input_button.office_lights
indirect: light.office_indirect_lights
direct: light.office_direct_lights
task: light.office_desk_lamp
```

| Option | Value |
|---|---|
| `button` | The `input_button` helper set as **Dashboard buttons** in the room's automation (required) |
| `indirect`, `direct`, `task` | The same lights as in the automation: one entity or a list. At least one layer is required |
| `name` | Defaults to *Lights* |
| `icon` | Defaults to `mdi:lightbulb-group` |
