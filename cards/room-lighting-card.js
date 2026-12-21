/*
 * Room lighting card: companion to the room_lighting blueprint.
 * Shows which light layers are on, coloured like the lights. Tap the card for
 * the next light mode, or the power button to switch the room off. See
 * cards/README.md.
 */
const LAYERS = [
  ["indirect", "Indirect", "mdi:led-strip-variant"],
  ["direct", "Direct", "mdi:ceiling-light"],
  ["task", "Task", "mdi:desk-lamp"],
];
const MOTION_ICON = "mdi:motion-sensor";

const toList = (value) => (value == null ? [] : [].concat(value));

const STYLE = `
  :host { display: block; height: 100%; }
  ha-card {
    display: flex; align-items: center; height: 100%; min-height: 56px;
    box-sizing: border-box; overflow: hidden;
    --room-color: var(--state-inactive-color, #9e9e9e);
  }
  ha-card.on { --room-color: var(--light-color, var(--state-light-active-color, #ffc107)); }
  button {
    font: inherit; color: inherit; background: none; border: 0; margin: 0;
    cursor: pointer; -webkit-tap-highlight-color: transparent;
  }
  button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: -2px; }
  button:disabled { cursor: default; }
  .next {
    flex: 1; min-width: 0; align-self: stretch; display: flex; align-items: center;
    gap: 10px; padding: 0 10px; text-align: start; border-radius: inherit;
  }
  .next:active:not(:disabled) { background: rgba(127, 127, 127, 0.12); }
  .icon, .off {
    position: relative; flex: none; display: grid; place-items: center;
    border-radius: 50%; color: var(--room-color);
  }
  .icon { width: 36px; height: 36px; }
  ha-card.on .icon, ha-card.on .off:not(:disabled) { filter: var(--light-brightness, none); }
  .off { width: 44px; height: 44px; margin-inline-end: 8px; }
  .icon::before, .off::before {
    content: ""; position: absolute; inset: 0; border-radius: inherit;
    background: currentColor; opacity: 0.2;
  }
  .off:active:not(:disabled)::before { opacity: 0.4; }
  .off:disabled { opacity: 0.4; }
  ha-icon { position: relative; --mdc-icon-size: 24px; }
  .text { min-width: 0; display: flex; flex-direction: column; }
  .text span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .name { font-size: 14px; font-weight: 500; line-height: 20px; }
  .state { font-size: 12px; line-height: 16px; display: flex; gap: 4px; align-items: center; }
  .state ha-icon { --mdc-icon-size: 16px; color: var(--disabled-text-color); }
  .state ha-icon.active { color: var(--room-color); }
`;

class RoomLightingCard extends HTMLElement {
  setConfig(config) {
    if (!config.button) throw new Error("Set 'button' to the room's input_button helper");
    this._layers = LAYERS.map(([key, label, icon]) => ({ label, icon, lights: toList(config[key]) }))
      .filter((layer) => layer.lights.length > 0);
    if (!this._layers.length) throw new Error("Set at least one of 'indirect', 'direct' or 'task'");
    this._config = config;
    this._build();
    if (this._hass) this._update();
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
        <button class="next" type="button">
          <span class="icon"><ha-icon></ha-icon></span>
          <span class="text"><span class="name"></span><span class="state"></span></span>
        </button>
        <button class="off" type="button"><ha-icon icon="mdi:power"></ha-icon></button>
      </ha-card>`;
    const find = (selector) => this.shadowRoot.querySelector(selector);
    this._card = find("ha-card");
    this._next = find(".next");
    this._off = find(".off");
    this._state = find(".state");
    const name = this._config.name || "Lights";
    find(".name").textContent = name;
    find(".icon ha-icon").setAttribute("icon", this._config.icon || "mdi:lightbulb-group");
    this._off.setAttribute("aria-label", `${name}: off`);
    this._next.addEventListener("click", () =>
      this._call("input_button", "press", this._config.button));
    this._off.addEventListener("click", () => {
      const lights = this._lightsOn();
      if (lights.length) this._call("light", "turn_off", lights);
    });
  }

  _isOn(entityId) {
    return this._hass?.states[entityId]?.state === "on";
  }

  _lightsOn() {
    const lights = this._layers.flatMap((layer) => layer.lights);
    return [...new Set(lights)].filter((id) => this._isOn(id));
  }

  _call(domain, service, entityId) {
    this.dispatchEvent(new CustomEvent("haptic", { detail: "light", bubbles: true, composed: true }));
    this._hass.callService(domain, service, {}, { entity_id: entityId });
  }

  // Colour and brightness of the lights that are on: from Adaptive Lighting,
  // unless a light is under manual control or no switch is set, then from the
  // lights themselves.
  _lightLook(onLights) {
    const al = this._config.adaptive_lighting && this._hass.states[this._config.adaptive_lighting];
    const manual = toList(al?.attributes.manual_control);
    if (al?.state === "on" && al.attributes.rgb_color
        && !onLights.some((id) => manual.includes(id))) {
      return { rgb: al.attributes.rgb_color, brightness: (al.attributes.brightness_pct ?? 100) * 2.55 };
    }
    const attrs = onLights.map((id) => this._hass.states[id].attributes);
    const rgbs = attrs.map((a) => a.rgb_color).filter(Boolean);
    const levels = attrs.map((a) => a.brightness).filter((b) => b != null);
    const avg = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;
    return {
      rgb: rgbs.length ? [0, 1, 2].map((i) => Math.round(avg(rgbs.map((c) => c[i])))) : null,
      brightness: levels.length ? avg(levels) : null,
    };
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

    // One icon per layer the room has, lit when on, plus a motion icon in rooms
    // with an override helper. The words stay available as the label.
    let text = "Off";
    if (unavailable) text = "Unavailable";
    else if (on) text = layersOn.map((layer) => layer.label).join(" + ") + (byMotion ? ", motion" : "");
    const icons = unavailable ? [] : [
      ...this._layers.map((layer) => [layer.icon, layersOn.includes(layer)]),
      ...(this._config.override ? [[MOTION_ICON, byMotion]] : []),
    ];
    this._state.replaceChildren(...(unavailable ? [text] : icons.map(([icon, active]) => {
      const el = document.createElement("ha-icon");
      el.setAttribute("icon", icon);
      el.classList.toggle("active", active);
      return el;
    })));
    this._state.setAttribute("aria-label", text);
    this._state.title = text;

    this._card.classList.toggle("on", on);
    const look = on ? this._lightLook(this._lightsOn()) : {};
    this._card.style.setProperty("--light-color", look.rgb ? `rgb(${look.rgb.join(",")})` : "");
    // Same mapping as Home Assistant's own light tiles.
    this._card.style.setProperty("--light-brightness",
      look.brightness != null ? `brightness(${(look.brightness + 245) / 5}%)` : "");
    this._next.disabled = !available(this._config.button);
    this._off.disabled = !on;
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
    description: "Light mode of a room, with next mode and off.",
  });
}
