# Blueprints

## Room lighting (`automation/room_lighting/room_lighting.yaml`)

One automation per room. It controls up to three lighting layers from Hue buttons and an optional motion sensor. Adaptive Lighting keeps handling brightness and colour temperature, so there are no brighten or dim controls.

| Layer | Use for |
|---|---|
| **Direct** | Downlights, spots, ceiling lights |
| **Indirect** | Uplights, strips, ambient/bounce light |
| **Task** | Reading, desk and other focused lights |

When a layer has several bulbs, select the room/category **Light Group** helper rather than the individual bulbs.

### Behaviour

| Input | Action |
|---|---|
| Main button, short press | Steps to the next **light mode**: **1 Indirect → 2 Indirect + Direct → 3 Indirect + Direct + Task → Off**, then back to 1. Layers the room doesn't have are skipped, and repeated modes are merged. If the room is on in a combination that is not one of the modes (for example only Direct, switched on from the dashboard), the next press switches it off. |
| Dashboard button (optional `input_button` helper) | Same as a main-button short press. |
| Main button, long press | Room off. |
| Off button (optional `input_button` helper) | Room off. Share one helper between all rooms for an "all lights off" button. |
| Motion | If the room is off, no manual override is active and it is darker than the lux threshold: **mode 1** (Indirect) on. |
| No motion for *N* minutes (default 5) | Room off, unless the manual override is on. |
| Room switched off (any source, including the dashboard) | Clears the manual override and resets Adaptive Lighting's manual-control flags. |

**Hue button events.** Home Assistant's Hue integration knows `initial_press`, `repeat`, `short_release`, `long_press`, `long_release` and `double_short_release`, but each device only sends a subset. The entity's `event_types` attribute (*Developer tools → States*) lists what yours supports, and `event_type` shows the last one received. A short press is `short_release`. A hold normally gives `initial_press`, then `repeat` events while held, then `long_release`; some setups also send `long_press`. The blueprint switches the room off on the first `long_press` or `repeat`, which is safe because switching off can be repeated. Both lists can be changed per room in the blueprint inputs.

**Manual override.** Motion normally switches a room off after *N* minutes without motion. That would turn off a light you chose with a button, for example while you sit still reading. So using a button switches on the room's **manual override** helper, and while it is on motion never switches the room off. The override clears only when the room goes off, so lights you set with a button stay on until you switch them off (long press, or cycle past the last mode). There is deliberately no timeout. Without a motion sensor the override does nothing, so rooms without one don't need the helper.

### Setup

1. **Import the blueprint**
   - From GitHub, once this repo is pushed: *Settings → Automations & scenes → Blueprints → Import blueprint* with the file's GitHub URL.
   - Or copy `room_lighting.yaml` to `/config/blueprints/automation/room_lighting/` and reload automations.
2. **Create an override helper** for each room that has a motion sensor: *Settings → Devices & services → Helpers → Toggle*.
3. **Find your button events.** Buttons must be `event.*` entities (Hue, Zigbee2MQTT and Matter remotes provide these). Press each button and check *Developer tools → States* for the entity's `event_type` attribute. Hue uses `initial_press`, `short_release`, `double_short_release`, `repeat`, `long_press` and `long_release`.
4. **Create the automation** from the blueprint (*Create automation → Room lighting*) and fill in the room's inputs.

### Example configuration

| Input | Value |
|---|---|
| Direct lights | Select the room's direct-light entities |
| Indirect lights | Select the room's indirect-light entities |
| Main buttons | Select the room's `event.*` button entities |
| Dashboard buttons | Create a room-specific `input_button` helper (optional) |
| Off buttons | Select a shared "all lights off" `input_button` helper (optional) |
| Motion sensor | Select the room's motion sensor (optional) |
| Lux sensor | Select the room's illuminance sensor (optional) |
| Manual override helper | Create a room-specific `input_boolean` helper |
| Adaptive Lighting switch | Select the room's Adaptive Lighting switch (optional) |

Keep lights with a separate purpose outside the layer groups and control them separately.

### Notes and limitations

- **The current mode is read from which layers are on.** A press after motion switched Indirect on therefore continues with mode 2. After switching lights on, the automation waits up to 3 s for them to report `on`, so quick repeated presses (they queue) see the right state. If your lights report their state slowly, a very fast second press may repeat a mode.
- **A layer counts as on when any of its lights is on.** A task light shared with another layer would confuse the mode detection.
- **Light groups.** `light.turn_on` on a group switches all its members. Make sure no bulb appears in more than one layer.
- **Restart.** When Home Assistant restarts, or the automation reloads, while the motion-off delay is running, the delay starts again and the room still goes off, up to a minute later than usual. The manual override still keeps the room on. This also switches off lights that were turned on without motion or a button, for example from the app, if they are on during the restart.
- **Without an override helper,** motion will also switch off lights that you turned on with a button.

### Upgrading from the previous version

The inputs **Default layers**, **Brighten / Dim / Off buttons**, **Dim step**, **Multi-press window** and **Manual override timeout** were removed, along with dimming. Edit the YAML of each existing automation (⋮ → *Edit in YAML*) and remove any of `default_layers`, `dim_up_buttons`, `dim_down_buttons`, `off_buttons`, `dim_step`, `multi_press_window` and `override_timeout`, otherwise the automation will refuse to load. **Long press event types** now means "switch off" and defaults to `long_press` and `repeat`. The inputs were regrouped (the override helper moved into **Motion**, Adaptive Lighting into **Adaptive Lighting**), but their names are unchanged, so existing automations keep their values. Reload automations afterwards.

**Manual light-on timestamp** (`manual_light_on_helper`) was removed later, because Night Mode no longer uses it. Remove it from the YAML in the same way.

### Setup In Particular

- go to *Settings → Devices & services → Helpers*
- Create Helper *Group → Light Group*
- "Room Direct Lights" and "Room Indirect Lights" and "Room Task Lights"
- go to *Settings → Devices & services → Integrations*
- choose "Adaptive Lighting" and then "Add Entry"
- duplicate an existing room (for the same settings), adjust entities
- go to *Settings → Automations & scenes → Blueprints*
- create a new automation using the "Room lighting" blueprint
- after creation adjust the "Area" from the main list

## Jukebox (`automation/jukebox/jukebox.yaml`)

Companion to the [Jukebox card's Party Mode](../cards/README.md#party-mode), for Sonos speakers. The card starts the party; this blueprint does what has to work without a dashboard open:

- **Volumes back:** when the party ends, also in the Sonos app, every speaker returns to its volume from before the party after about 3 seconds. A speaker that is unavailable at that moment keeps the party volume.
- **Late speakers:** a speaker that comes back during the party, such as a portable one that wakes up, gets the party volume and joins by itself. A speaker that just woke up can refuse at first, so this is tried up to six times, about five seconds apart. A speaker you take out of the group yourself stays out.
- **TV sound:** when one of the speakers starts to play the sound of the TV, the party ends and the music stops in the other rooms.
- **End with the house (optional):** the party ends when an entity you choose changes to one of the states you choose, such as a house mode that becomes Away. The leading speaker is not paused by this, so pause the music in your own automation if you want silence.
- **Welcome station (optional):** a speaker that comes back while there is no party, such as a portable one you turn on in the bathroom, starts a Sonos favorite at its own volume. You can add conditions, such as somebody being home. It does not start after a dropout shorter than a minute, or when the speaker returns about 10 minutes after it disappeared: a sleeping Sonos Roam shows up for 3 minutes then, without anybody turning it on.

Setup:

1. Create an `input_text` helper with a maximum length of 255. It keeps the old volumes and is empty when there is no party.
2. Create one automation from the **Jukebox** blueprint, with the same speakers and volume as in the card, and the helper as **Volume memory**.
3. Set the same helper as `memory` in the Party Mode card.
4. Optionally choose the entity and the states that end the party.
5. Optionally choose the speakers that start by themselves, with the station, its volume and conditions.

## Tap Dial (`automation/tap_dial/tap_dial.yaml`)

A Hue Tap Dial for the light in the whole house and the music on one speaker. It needs [Adaptive Lighting](https://github.com/basnijholt/adaptive-lighting).

| Button | Short press | Long press |
| --- | --- | --- |
| 1 | The dial controls the brightness | Brightness back to automatic |
| 2 | The dial controls the colour, warm to cool | Colour back to automatic |
| 3 | Play or pause; the dial then controls the volume | Next track (not for radio) |
| 4 | Start the music you chose; if music already plays, the dial controls the volume | Mute, or sound again |

- **Light:** the dial moves the limits of every selected room up or down with `adaptive_lighting.change_switch_settings`. The light stays adaptive, only brighter or cooler than it would choose, also in rooms you switch on later. The settings of Adaptive Lighting itself do not change. Lamps under manual control keep their own setting.
- **On a dashboard:** the brightness and colour helpers hold how far the light is from automatic. Set them to 0 from a badge or button to go back.
- **Back to automatic:** with a long press, when the last of the selected lights goes off, and when Home Assistant starts. There is no fixed time.
- **When turning does nothing for the light:** while all lights are off, during sleep mode, and at the end of the range.
- **Without a button:** the dial controls the volume while music plays, and otherwise the brightness. It goes back to that after 10 seconds without turning. TV sound does not count as music.
- **The Hue bridge reports about once a second**, so the light and the volume follow in steps. The volume changes by at most 25% per report.
- **Music never starts too loud:** button 4 starts the music at 50%. Button 3 first turns the speaker down to 50% if it is louder. You can turn it up afterwards.

Setup:

1. Create a **Dropdown** helper with the options `Brightness`, `Colour` and `Volume`.
2. Create three **Number** helpers: clicks (-200 to 200, step 1), brightness (-80 to 80, step 5) and colour (-3000 to 4500, step 250). As a slider, the last two also work on a dashboard. **Set each of them to 0 before you create the automation:** a new number helper starts at its lowest value.
3. Create an automation from the **Tap Dial** blueprint. All rooms must have the same four limits in Adaptive Lighting; enter those limits in the blueprint as well, and change them there too if you ever change them.

## House modes

### Night Mode (`automation/house_modes/night_mode.yaml`)

House Mode is a dropdown helper (`input_select`) and the single source of truth for the state of the house, for example with the options Home, Sleep, Away and Vacation. Night Mode is on while House Mode is **Sleep**. The in-bed sensor selects Sleep when you get into bed, but only from **Home**, so it never overrides a mode such as Away. By default it does so only while the sun is below the horizon (**Only while the sun is down**), so a daytime nap does not start Sleep; if you are already in bed at sunset, Sleep starts then. An optional **Bedtime delay** (default 0) makes it wait first. With the optional **Guest Mode helper** (an `input_boolean`) turned on, the in-bed sensor does not select Sleep, so nothing that follows Sleep runs while someone stays over. When the bed sensor goes `off`:

- **Wake window:** Night Mode ends once the sensor has been `off` for the wake window (default 5 minutes, 1-30). Getting back into bed cancels it, so a toilet trip does not end Night Mode.
- **Wake lights (optional):** Night Mode ends immediately when one of these lights is on while the sensor is `off`, in either order: turning it on after you get up, or getting up while it is on. Button, dashboard and app all count. Pick lights you only use when you are really up, and that motion does not turn on.
- **Manual on:** selecting Sleep yourself while the sensor already reads `off` starts the wake window then.

When House Mode becomes Sleep, the automation enables the selected Adaptive Lighting sleep-mode switches at once. After the **Lights off delay** (default 1 minute) the selected lights go off, including lights in rooms without a bed sensor. Leaving Sleep within the delay cancels it. Leave the bedroom lights out of the list if you want to keep them. If you get up during the night, the lights go off again after you get back into bed, with the same delay. When House Mode leaves Sleep, for any other option, it disables the sleep-mode switches. When Night Mode ends by itself it returns to Home. Lights are not automatically restored.

Setup:

1. Create a **Dropdown** helper (`input_select`) for House Mode, with at least the options `Home` and `Sleep`. Other names work too: set them as **Home option** and **Sleep option**.
2. Create an automation from the **Night Mode** blueprint.
3. Select the helper, in-bed sensor, all rooms' Adaptive Lighting sleep-mode switches, and the household lights to turn off.
4. Add the helper to a dashboard to see and select the mode yourself.
5. Optionally select **Wake lights** and adjust the **Wake window**.

Requires Home Assistant 2024.10 or newer. The bedtime delay, lights off delay and wake window timers do not survive a Home Assistant restart: if HA restarts while the timer is running, it only starts again on the next sensor or helper change. Turning lights off at bedtime does not end Night Mode. Unknown/unavailable bed states do not start the wake window.

**Upgrading:** the **Manual light-on timestamp** input (`manual_light_on_helper`) and the older `exit_buttons` have been removed from Night Mode; remove them from the automation's YAML, otherwise it will refuse to load. The **Night Mode helper** input (`night_mode_helper`, an `input_boolean`) has been replaced by **House Mode helper** (`house_mode_helper`, an `input_select`). Create the dropdown helper and select it in the automation. Point anything else that used the old helper at House Mode: turning on becomes changing to `Sleep`, and turning off becomes changing from `Sleep`. **Bedtime delay before lights go off** (`bedtime_lights_off_delay`) has been replaced by **Bedtime delay** (`bedtime_delay`), which now delays Sleep itself, so that everything that follows Sleep happens at the same moment.

Exiting Night Mode does not block future bed-sensor activation: a later off-to-on transition of the in-bed sensor can enter Night Mode again.

### Adding other modes

Use House Mode as the canonical state and keep two layers apart:

1. **What selects a mode:** the in-bed sensor, presence, a timer or you.
2. **What a mode does:** automations that trigger only on House Mode changing.

Selecting a mode by hand then does exactly the same as when the house selects it, and new behaviour is one more automation with House Mode as its trigger. Away and Vacation are not blueprints: simple automations are enough for one household.
