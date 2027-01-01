# Dashboard cards

## Room lighting card (`room-lighting-card.js`)

Companion to the [room lighting blueprint](../blueprints/README.md#room-lighting-automationroom_lightingroom_lightingyaml). One card per room that shows which light layers are on, with a shape per layer: a ring for Indirect, a dot for Direct and a square for Task. Lit shapes are on, faint ones are off. On a wide card, such as a full-width one, each shape also shows its layer name. While the room is on, its icon and shapes take the colour of the lights that are on, the same way Home Assistant's own light tiles do. With Adaptive Lighting, that is the colour it currently sets.

- **Tap the card:** next light mode, the same as a short press on the Hue button.
- **Tap the room icon:** room off. When the room is off, all its lights go on instead. In a room with an `override` helper, that also switches the helper on, like a button press does, so motion leaves the lights alone.
- **Hand badge:** while a lamp that is on was changed by hand, a small hand shows at the bottom of the room icon: Adaptive Lighting leaves that lamp alone until you long press the card. Needs `adaptive_lighting`.
- **Long press the card or the room icon:** back to the room's defaults. Lights you changed by hand lose their manual control, so Adaptive Lighting gives the lights that are on its current colour and brightness, and in a room with an `override` helper, motion is in charge again. The room icon pulses to confirm. Needs `adaptive_lighting`.

### How it works with the blueprint and Adaptive Lighting

Each part has one job, so there is one source of truth for each question:

| Part | Job |
|---|---|
| [Room lighting blueprint](../blueprints/README.md#room-lighting-automationroom_lightingroom_lightingyaml) | Decides which layers are on (Indirect, Direct, Task). Hue buttons and the dashboard step through the light modes. In rooms with a motion sensor, motion switches the lights, unless someone pressed a button: the override helper then keeps motion out of it. |
| [Adaptive Lighting](https://github.com/basnijholt/adaptive-lighting) | Decides the colour temperature and brightness of the Indirect and Direct lights that are on, following the time of day. Task lights are never part of it: they always keep their own setting. A light someone changes by hand becomes manually controlled, and Adaptive Lighting leaves it alone. |
| This card | Shows and operates the room, and keeps no logic or settings of its own. The shapes show which layers are on, the badge shows whether motion switched the room on, and the colour is the lights' real colour, the same as Home Assistant's own light tiles. |

The principles behind it:

- **The card shows the real state.** It never invents colours or logic of its own, so what it shows always matches the lights and the other Home Assistant cards.
- **Hand control is a temporary exception.** A button press, a tap or a manual change overrides the automation. A long press on the card undoes all of that: Adaptive Lighting and, where there is a sensor, motion are back in charge. The light mode itself stays as it is.
- **Home Assistant conventions where they exist.** On the room tabs, the individual lights use standard tiles: tap the icon to switch, tap the rest for the details. The custom card is only there for what Home Assistant cannot show, such as layers and motion.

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
| `icon` | Defaults to `mdi:lightbulb-group`, and `mdi:lightbulb-group-off` while the room is off |
| `icon_off` | Icon while the room is off, for a custom `icon` (optional). Without it, a custom icon stays the same |

## Jukebox (`jukebox-card.js`)

The now playing card: one full-width card per media player, with the cover, the title, the artist, the player's name, volume in steps of 5%, play/pause, next and a panel to choose music from. Made for Sonos, but it uses only Home Assistant's own media player actions. The card follows the player's status, and the controls keep their column when it changes form:

- **Playing or paused:** the full card. Full colour means that it plays, and small bars move on the cover. A paused card is grey, with the volume and the play button in a softer colour. While something with an end plays, the time left counts down on the cover, such as "3:12". Radio has no end, so it shows no time. There are no words for the status of the player. Next is greyed out for radio, which has no next track.
- **Idle:** the full card stays for a minute with what played last, then it shrinks to one row as tall as a tile, with play and the panel. Sonos reports radio that you stop as idle, and other music as paused.
- **TV or line-in sound:** the same low row with a coloured icon and the volume, because this sound cannot be paused.
- **Starting:** a ring turns around the play button from the moment you press play or choose music until it plays. The TV row gets a play button for that time.
- **Did not start:** after an error, or after 15 seconds without music, the ring turns red, blinks three times and stays for 10 seconds. Press the button to try again. The card only knows this for music that you start on the card itself.
- **Unavailable:** a dimmed low row with a crossed-out speaker and no buttons.
- **Volume:** when it changes, also from another app or a button, the percentage takes the place of the speaker icon for 2 seconds. Tap the icon to mute the speaker, and again for sound; it is crossed out while the speaker is muted.

What you can tap:

- **Cover, icon or name:** the player's details.
- **Playlist icon:** opens the panel with covers. It has the player's own sources, such as the Sonos favorites, and TV or line-in. What plays now has a coloured border.
- **Frisky:** with the [Frisky Radio integration](../custom_components/README.md), the panel also has the Frisky streams, with the show that is on now. The card asks Home Assistant to play a stream by name and never handles its address.
- **Volume:** the speaker follows the slider while you move it. The speaker icon shows the percentage while you move the slider.

The card grows and shrinks with an animation, unless your device asks for reduced motion.

After you choose something, the card stays as it is, with the turning ring, until the new music plays. The covers in the panel come straight from Frisky and the music service, as in Home Assistant's media browser.

With a `video` player, such as Plex on a TV that plays through the speaker, the card also shows what you watch: the episode with the series and its number below it (`Series · S04E03`), or the film with its year. Whatever is playing goes first; if both or neither play, the music does. The volume stays the speaker's. Play/pause controls the video if its player allows that, and is greyed out otherwise.

### Install

The same as the room lighting card, with `jukebox-card.js` as the file name.

### Configuration

```yaml
type: custom:jukebox-card
entity: media_player.living_room
name: Living room
```

| Option | Value |
|---|---|
| `entity` | The media player (required) |
| `name` | Defaults to the player's own name |
| `video` | A media player whose picture and title to show, such as Plex on the TV (optional) |

### Party Mode

A low row, in the same file, that plays one choice on all Sonos speakers at the same volume. It makes one Sonos group of them, the same as in the Sonos app, so Sonos keeps them in sync. Its panel has the Frisky streams and the favorites, without TV and line-in.

```yaml
type: custom:jukebox-party-card
entities:
  - media_player.office
  - media_player.living_room
volume: 50
```

| Option | Value |
|---|---|
| `entities` | The Sonos speakers (required); other players are left out. The first one that is available leads and the others join it, so put a speaker without a TV first: a TV that goes on can take over its speaker, and with it the group |
| `volume` | The volume for every speaker, in percent. Defaults to 50 |
| `name` | Defaults to *Party Mode* |
| `auto_hide` | `true` shows the row only during a party (optional). Something else then has to open the panel, such as the heading above it |

| `memory` | An `input_text` helper that keeps the volumes from before the party (optional). Needed for the [Jukebox blueprint](../blueprints/README.md#jukebox-automationjukeboxjukeboxyaml), which puts them back when the party ends |

To open the panel from a heading, or any other card with a tap action:

```yaml
type: heading
heading: Media
tap_action:
  action: fire-dom-event
  jukebox: party
```

Add `source` with the name of a Sonos favorite to start the party with it right away, without the panel:

```yaml
tap_action:
  action: fire-dom-event
  jukebox: party
  source: My favorite station
```

With `stop: true` instead of `source`, it stops the music and ends the party.

Choosing music starts it on the leading speaker. Once it really plays, the other speakers get the party volume and join, a few seconds later: a speaker that joins while the music is still loading can stay silent for the whole first song. Speakers that are unavailable are left out; choose again to add one that comes back, or let the [Jukebox blueprint](../blueprints/README.md#jukebox-automationjukeboxjukeboxyaml) do that. During the party the row shows which rooms play along, and the cross ends it: the leading speaker plays on, the others stop, and the volumes stay as they are unless you use that blueprint.

## Energy today card (`energy-today-card.js`)

What you used today, with something to compare it to. It is as large as Home Assistant's own sensor card with a graph, so the two fit next to each other.

- **Comparison:** today against the average of the past seven days at the same time of day, such as "20% more than usual". Within 10% it says "About as usual". It stays empty just after midnight, and until there are three days to compare with.
- **Bars:** the past seven days and today, with today in the accent colour. Point at a bar for its day and amount.
- **Tap:** the details of the sensor.

It also works for time, such as how long the heating was on today: use a **History stats** helper of the type *Time*, from midnight until now, with the state class *Total increasing*.

The card reads Home Assistant's long-term statistics and needs no other sensors or helpers. It updates every five minutes.

Install it the same way as the other cards, with `energy-today-card.js` as the file name.

```yaml
type: custom:energy-today-card
entity: sensor.electricity_total
```

| Option | Value |
|---|---|
| `entity` | An energy sensor that only counts up, such as the total of a smart meter, or a duration sensor that starts again every day (required) |
| `name` | Defaults to *Used today* |
| `icon` | Defaults to `mdi:lightning-bolt` |

## Christmas card (`christmas-card.js`)

A small winter scene with falling snow that works as a button. Use two of them side by side:

```yaml
type: custom:christmas-card
scene: tree
entity: light.christmas_tree
```

```yaml
type: custom:christmas-card
scene: party
entity: media_player.living_room
source: My favorite station
```

- **Tree:** a tap switches the light; the bulbs twinkle while it is on. The button in the corner opens its brightness and effects.
- **Party:** a tap starts the Sonos favorite in `source` in the [Party Mode](#party-mode) of the Jukebox card, which has to be on the same view. `entity` is the leading speaker. While that speaker plays the station, the speaker in the picture dances and the icon in the corner changes from play to moving bars, and another tap stops the music in every room and ends the party.

Both scenes can go to sleep with the house (optional). While `night_entity` has the state `night_state` (default `Sleep`), the snow stops falling, the moon and stars come out, the tree goes dark and the speaker snores. The buttons keep working, and a tree or party that is on stays lit.

```yaml
night_entity: input_select.house_mode
night_state: Sleep
```

`name` replaces the title (optional). The animations stop when your device asks for reduced motion.

## Date badge (`date-badge.js`)

The day, date and time as plain text in a row of dashboard badges: two small lines, such as **Tu** 29 above 09:44, or one full line, such as **Tuesday** 29 December · 09:44. It is one badge that changes its text, so it keeps its place in the row.

It follows the language, date and time format of the Home Assistant user, and needs no entity. Home Assistant sends the time every minute, so it is always the clock of the server, never that of the phone.

Install it the same way as the other cards, with `date-badge.js` as the file name. Then add it as the first of the badges of a view:

```yaml
badges:
  - type: custom:date-badge
```

There are no options. The small lines show while the view has one column and the window is narrow enough for Home Assistant to hide its sidebar, such as on a phone. The badge reads the number of columns from Home Assistant, so it changes together with the page. This needs a view of the type *Sections* and a browser with CSS style queries; without them, the badge always shows the full line.

The date stays on the left and the badges after it are aligned to the right, at every width. If they do not fit, the row scrolls or wraps, as set in the view's header. Leave that header without a title or card: with one, the row gets only part of the width on a wide screen.
