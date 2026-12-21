/*
 * Room lighting card: companion to the room_lighting blueprint.
 * Shows which light layers are on, coloured like the lights. Tap the card for
 * the next light mode; tap the room icon to switch the room off, or, when it
 * is off, all its lights on. Long press to hand the room back to Adaptive
 * Lighting. See cards/README.md.
 */
// Each layer has its own shape: a ring for indirect (bounced) light, a dot for
// direct light and a square for task light.
const LAYERS = [
  ["indirect", "Indirect", "ring"],
  ["direct", "Direct", "dot"],
  ["task", "Task", "square"],
];
const MOTION_ICON = "mdi:motion-sensor";
const MANUAL_ICON = "mdi:hand-back-right";
const HOLD_MS = 500;

const toList = (value) => (value == null ? [] : [].concat(value));

const STYLE = `
  :host { display: block; height: 100%; }
  ha-card {
    display: flex; align-items: center; height: 100%; min-height: 56px;
    box-sizing: border-box; overflow: hidden;
    container: room / inline-size;
    --room-color: var(--state-inactive-color, #9e9e9e);
  }
  ha-card.on { --room-color: var(--light-color, var(--state-light-active-color, #ffc107)); }
  button {
    font: inherit; color: inherit; background: none; border: 0; margin: 0;
    cursor: pointer; -webkit-tap-highlight-color: transparent;
    -webkit-touch-callout: none; user-select: none; touch-action: manipulation;
  }
  button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: -2px; }
  button:disabled { cursor: default; }
  .next {
    flex: 1; min-width: 0; align-self: stretch; display: flex; align-items: center;
    padding: 0 10px 0 6px; text-align: start;
  }
  .next:active:not(:disabled), .toggle:active:not(:disabled) { background: rgba(127, 127, 127, 0.12); }
  /* 44px tap target around the 36px room icon. */
  .toggle { flex: none; padding: 4px; margin-inline-start: 6px; border-radius: 50%; }
  .icon {
    position: relative; display: grid; place-items: center; width: 36px; height: 36px;
    border-radius: 50%; color: var(--room-color);
  }
  .icon::before {
    content: ""; position: absolute; inset: 0; border-radius: inherit;
    background: currentColor; opacity: 0.2;
  }
  ha-icon { position: relative; --mdc-icon-size: 24px; }
  .text { min-width: 0; display: flex; flex-direction: column; }
  .text span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .name { font-size: 14px; font-weight: 500; line-height: 20px; }
  .state { font-size: 12px; line-height: 16px; min-height: 16px; display: flex; gap: 6px; align-items: center; }
  /* Shape = layer, colour = state: light colour when on, faint grey when off. */
  .shape { flex: none; width: 12px; height: 12px; box-sizing: border-box; color: var(--disabled-text-color); opacity: 0.5; }
  .shape.active { color: var(--room-color); opacity: 1; }
  /* Layer names next to the shapes, only when the card is wide enough. */
  .layer { display: flex; align-items: center; gap: 4px; }
  .layer-name { display: none; color: var(--secondary-text-color); }
  .layer.active .layer-name { color: var(--primary-text-color); }
  @container room (min-width: 300px) {
    .layer-name { display: inline; }
    .state { gap: 12px; }
  }
  .ring { border: 2.5px solid currentColor; border-radius: 50%; }
  .dot { background: currentColor; border-radius: 50%; }
  .square { background: currentColor; border-radius: 3px; width: 11px; height: 11px; }
  /* Shown on the room icon only while motion switched the room on. */
  .badge {
    position: absolute; top: -4px; right: -4px; width: 16px; height: 16px;
    display: none; place-items: center; border-radius: 50%;
    background: var(--room-color); color: var(--card-background-color, #fff);
  }
  .badge ha-icon { --mdc-icon-size: 12px; display: flex; }
  ha-card.motion .badge.motion, ha-card.manual .badge.manual { display: grid; }
  /* Shown at the bottom while a lamp that is on was changed by hand, so
     Adaptive Lighting leaves it alone. */
  .badge.manual { top: auto; bottom: -4px; }
  /* Confirms a long press. */
  .icon.pulse { animation: pulse 0.6s ease-out; }
  @keyframes pulse {
    0% { box-shadow: 0 0 0 0 var(--room-color); transform: scale(1); }
    30% { transform: scale(1.15); }
    100% { box-shadow: 0 0 0 14px transparent; transform: scale(1); }
  }
  @media (prefers-reduced-motion: reduce) { .icon.pulse { animation: none; } }
  .probe { display: none; }
`;

class RoomLightingCard extends HTMLElement {
  setConfig(config) {
    if (!config.button) throw new Error("Set 'button' to the room's input_button helper");
    this._layers = LAYERS.map(([key, label, shape]) => ({ label, shape, lights: toList(config[key]) }))
      .filter((layer) => layer.lights.length > 0);
    if (!this._layers.length) throw new Error("Set at least one of 'indirect', 'direct' or 'task'");
    this._config = config;
    this._build();
    if (this._hass) this._update();
  }

  // Colours depend on the theme, which can only be read once the card is shown.
  connectedCallback() {
    if (this._config && this._hass) this._update();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._config) this._update();
  }

  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `
      <style>${STYLE}</style>
      <ha-card>
        <button class="toggle" type="button"><span class="icon"><ha-icon></ha-icon><span class="badge motion"><ha-icon icon="${MOTION_ICON}"></ha-icon></span><span class="badge manual"><ha-icon icon="${MANUAL_ICON}"></ha-icon></span></span></button>
        <button class="next" type="button">
          <span class="text"><span class="name"></span><span class="state"></span></span>
        </button>
      </ha-card>
      <span class="probe"></span>`;
    const find = (selector) => this.shadowRoot.querySelector(selector);
    this._card = find("ha-card");
    this._next = find(".next");
    this._toggle = find(".toggle");
    this._icon = find(".icon");
    // Without this, the pulse would play again each time the card is shown,
    // for example when switching tabs.
    this._icon.addEventListener("animationend", () => this._icon.classList.remove("pulse"));
    this._state = find(".state");
    this._probe = find(".probe");
    this._name = this._config.name || "Lights";
    find(".name").textContent = this._name;
    this._roomIcon = find(".icon > ha-icon");
    // A long press anywhere hands the room back to Adaptive Lighting.
    this._holdToReset(this._next);
    this._holdToReset(this._toggle);
    this._next.addEventListener("click", () =>
      this._call("input_button", "press", this._config.button));
    // Room on: switch it off. Room off: all layers on, and, like a button press
    // in the blueprint, the override helper on so motion leaves the room alone.
    this._toggle.addEventListener("click", () => {
      const lights = this._lightsOn();
      if (lights.length) {
        this._call("light", "turn_off", lights);
        return;
      }
      this._call("light", "turn_on", [...new Set(this._layers.flatMap((layer) => layer.lights))]);
      if (this._config.override) this._call("input_boolean", "turn_on", this._config.override, false);
    });
  }

  // A press of at least HOLD_MS resets instead of doing the button's own
  // action. The reset happens as soon as the time is up while the finger is
  // still down, or else when the click comes, measured from the press, so a
  // cancelled timer (touch screens do that) cannot turn it into a tap.
  _holdToReset(button) {
    let timer = null;
    let downAt = 0;
    let done = false;
    let start = null;
    const stop = () => { clearTimeout(timer); timer = null; };
    const reset = () => { stop(); done = true; this._reset(); };
    const press = (x, y) => {
      if (!this._config.adaptive_lighting || button.disabled) return;
      downAt = Date.now();
      done = false;
      start = [x, y];
      stop();
      timer = setTimeout(reset, HOLD_MS);
    };
    // A finger that moves more than a little is scrolling, not holding.
    const move = (x, y) => {
      if (start && Math.hypot(x - start[0], y - start[1]) > 10) { stop(); downAt = 0; start = null; }
    };
    button.addEventListener("pointerdown", (e) => press(e.clientX, e.clientY));
    button.addEventListener("touchstart", (e) => { if (!downAt || Date.now() - downAt > 50) press(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
    button.addEventListener("pointermove", (e) => move(e.clientX, e.clientY));
    button.addEventListener("touchmove", (e) => move(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
    button.addEventListener("contextmenu", (event) => event.preventDefault());
    button.addEventListener("click", (event) => {
      const held = done || (downAt && Date.now() - downAt >= HOLD_MS);
      stop();
      downAt = 0;
      start = null;
      if (!held) return;
      event.stopImmediatePropagation();
      if (!done) this._reset();
      done = false;
    }, true);
  }

  // Back to the room's defaults: Adaptive Lighting takes back all the lights
  // it manages (it then adapts the ones that are on straight away; lights
  // that are off stay off), and in a room with an override helper, motion is
  // in charge again. The room icon pulses to confirm.
  _reset() {
    this.dispatchEvent(new CustomEvent("haptic", { detail: "success", bubbles: true, composed: true }));
    this._icon.classList.remove("pulse");
    void this._icon.offsetWidth;
    this._icon.classList.add("pulse");
    this._hass.callService("adaptive_lighting", "set_manual_control",
      { entity_id: this._config.adaptive_lighting, manual_control: false });
    if (this._config.override) this._call("input_boolean", "turn_off", this._config.override, false);
  }


  // Whether a lamp of this room that is on is under manual control: changed by
  // hand, so Adaptive Lighting leaves it alone. Groups count by their members.
  _manualOn() {
    const al = this._config.adaptive_lighting && this._hass.states[this._config.adaptive_lighting];
    const manual = toList(al?.attributes.manual_control);
    if (!manual.length) return false;
    const members = (id) => {
      const ids = this._hass.states[id]?.attributes.entity_id;
      return Array.isArray(ids) ? [id, ...ids] : [id];
    };
    return this._layers.flatMap((layer) => layer.lights).flatMap(members)
      .some((id) => manual.includes(id) && this._isOn(id));
  }

  _isOn(entityId) {
    return this._hass?.states[entityId]?.state === "on";
  }

  _lightsOn() {
    const lights = this._layers.flatMap((layer) => layer.lights);
    return [...new Set(lights)].filter((id) => this._isOn(id));
  }

  _call(domain, service, entityId, haptic = true) {
    if (haptic) this.dispatchEvent(new CustomEvent("haptic", { detail: "light", bubbles: true, composed: true }));
    this._hass.callService(domain, service, {}, { entity_id: entityId });
  }

  // Colour of the lights that are on, averaged. Adaptive
  // Lighting sets them, so the lights themselves show its current colour.
  _lightLook(onLights) {
    const attrs = onLights.map((id) => this._hass.states[id].attributes);
    const rgbs = attrs.map((a) => a.rgb_color).filter(Boolean);
    const avg = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;
    return {
      rgb: rgbs.length ? [0, 1, 2].map((i) => avg(rgbs.map((c) => c[i]))) : null,
    };
  }

  // A CSS colour as [r, g, b, alpha], as the browser resolves it in this card.
  _resolve(css) {
    this._probe.style.color = "";
    this._probe.style.color = css;
    const parts = getComputedStyle(this._probe).color.match(/[\d.]+/g);
    return parts && parts.length >= 3 ? [...parts.slice(0, 3).map(Number), parts[3] == null ? 1 : Number(parts[3])] : null;
  }

  // The colour the card shows for the lights, the same as Home Assistant's
  // own light tiles: the lights' colour, with pale colours made stronger
  // (white turns light grey), or the theme's light colour when they have none.
  _displayColor(look) {
    if (!look.rgb) {
      const theme = this._resolve("var(--state-light-active-color, #ffc107)");
      return theme ? `rgb(${theme.slice(0, 3).join(",")})` : "";
    }
    const [r, g, b] = look.rgb;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0;
    if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    let sat = max ? d / max : 0, val = max;
    if (sat < 0.4) {
      if (sat < 0.1) val = 225;
      else sat = 0.4;
    }
    const f = (n) => {
      const k = (n + h / 60) % 6;
      return val - val * sat * Math.max(0, Math.min(k, 4 - k, 1));
    };
    return `rgb(${[f(5), f(3), f(1)].map(Math.round).join(",")})`;
  }

  _update() {
    const available = (id) => {
      const state = this._hass.states[id]?.state;
      return state !== undefined && state !== "unavailable";
    };
    // Like the blueprint: a layer is on when any of its lights is on.
    const layersOn = this._layers.filter((layer) => layer.lights.some((id) => this._isOn(id)));
    const on = layersOn.length > 0;

    // Buttons and the dashboard switch the override helper on; motion does not.
    // So a room that is on while the override is off was switched on by motion.
    const override = this._config.override && this._hass.states[this._config.override];
    const byMotion = on && override?.state === "off";
    const unavailable = !this._layers.some((layer) => layer.lights.some(available));
    const manual = on && this._manualOn();

    // One shape per layer the room has, lit when on. The words stay available
    // as the label.
    let text = "Off";
    if (unavailable) text = "Unavailable";
    else if (on) {
      text = layersOn.map((layer) => layer.label).join(" + ")
        + (byMotion ? ", switched on by motion" : "") + (manual ? ", changed by hand" : "");
    }
    this._state.replaceChildren(...(unavailable ? [text] : this._layers.map((layer) => {
      const active = layersOn.includes(layer);
      const el = document.createElement("span");
      el.className = "layer";
      el.classList.toggle("active", active);
      const shape = document.createElement("span");
      shape.className = `shape ${layer.shape}`;
      shape.classList.toggle("active", active);
      const name = document.createElement("span");
      name.className = "layer-name";
      name.textContent = layer.label;
      el.append(shape, name);
      return el;
    })));
    this._state.setAttribute("aria-label", text);
    this._state.title = text;

    // Like Home Assistant's own light icons: crossed out while the room is off.
    // A custom icon stays the same unless an off icon is set too.
    const icon = this._config.icon
      ? (on ? this._config.icon : this._config.icon_off || this._config.icon)
      : (on ? "mdi:lightbulb-group" : "mdi:lightbulb-group-off");
    if (this._roomIcon.getAttribute("icon") !== icon) this._roomIcon.setAttribute("icon", icon);
    this._card.classList.toggle("on", on);
    this._card.classList.toggle("motion", byMotion);
    this._card.classList.toggle("manual", manual);
    const look = on ? this._lightLook(this._lightsOn()) : {};
    this._card.style.setProperty("--light-color", on ? this._displayColor(look) : "");
    this._next.disabled = !available(this._config.button);
    this._toggle.disabled = unavailable;
    this._toggle.setAttribute("aria-label", `${this._name}: ${on ? "off" : "on"}`);
  }

  getCardSize() {
    return 1;
  }

  getGridOptions() {
    return { columns: 12, rows: 1, min_columns: 6, min_rows: 1 };
  }
}

if (!customElements.get("room-lighting-card")) {
  customElements.define("room-lighting-card", RoomLightingCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "room-lighting-card",
    name: "Room lighting",
    description: "Light mode of a room: tap for the next mode, tap the icon for on or off.",
  });
}
