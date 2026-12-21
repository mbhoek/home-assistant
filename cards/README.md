# Dashboard cards

## Room lighting card (`room-lighting-card.js`)

Companion to the [room lighting blueprint](../blueprints/README.md#room-lighting-automationroom_lightingroom_lightingyaml). One card per room that shows which light layers are on, with a shape per layer: a ring for Indirect, a dot for Direct and a square for Task. Lit shapes are on, faint ones are off. While the room is on, its icon and shapes take the colour and brightness of the lights. Pale colours are made darker until they stand out on a white card, and the card uses those same colours on a dark theme, only lightening one that would get lost there. White light shows its colour temperature, from orange for warm light to blue for cool light, like the Adaptive Lighting colour charts.

- **Tap the card:** next light mode, the same as a short press on the Hue button.
- **Tap the room icon:** room off. When the room is off, all its lights go on instead. In a room with an `override` helper, that also switches the helper on, like a button press does, so motion leaves the lights alone.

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
adaptive_lighting: switch.adaptive_lighting_office
override: input_boolean.office_override
```

| Option | Value |
|---|---|
| `button` | The `input_button` helper set as **Dashboard buttons** in the room's automation (required) |
| `indirect`, `direct`, `task` | The same lights as in the automation: one entity or a list. At least one layer is required |
| `adaptive_lighting` | The room's main Adaptive Lighting switch (optional). The card then shows the colour and brightness Adaptive Lighting sets, unless a light is under manual control. Without it, the card uses the lights' own colour and brightness |
| `override` | The room's manual override helper, for rooms with a motion sensor (optional). The card then shows a small motion badge on the room icon while the lights are on because of motion |
| `name` | Defaults to *Lights* |
| `icon` | Defaults to `mdi:lightbulb-group` |
