# Dashboard cards

## Room lighting card (`room-lighting-card.js`)

Companion to the [room lighting blueprint](../blueprints/README.md#room-lighting-automationroom_lightingroom_lightingyaml). One card per room that shows which light layers are on, with a shape per layer: a ring for Indirect, a dot for Direct and a square for Task. Lit shapes are on, faint ones are off. While the room is on, its icon and shapes take the colour of the lights that are on, the same way Home Assistant's own light tiles do. With Adaptive Lighting, that is the colour it currently sets.

- **Tap the card:** next light mode, the same as a short press on the Hue button.
- **Tap the room icon:** room off. When the room is off, all its lights go on instead. In a room with an `override` helper, that also switches the helper on, like a button press does, so motion leaves the lights alone.
- **Long press the card or the room icon:** back to the room's defaults. Lights you changed by hand lose their manual control, so Adaptive Lighting gives the lights that are on its current colour and brightness, and in a room with an `override` helper, motion is in charge again. The room icon pulses to confirm. Needs `adaptive_lighting`.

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
override: input_boolean.office_override
```

| Option | Value |
|---|---|
| `button` | The `input_button` helper set as **Dashboard buttons** in the room's automation (required) |
| `indirect`, `direct`, `task` | The same lights as in the automation: one entity or a list. At least one layer is required |
| `override` | The room's manual override helper, for rooms with a motion sensor (optional). The card then shows a small motion badge on the room icon while the lights are on because of motion |
| `adaptive_lighting` | The room's main Adaptive Lighting switch (optional). Needed for the long press |
| `name` | Defaults to *Lights* |
| `icon` | Defaults to `mdi:lightbulb-group` |
