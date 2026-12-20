/*
 * Room lighting card: companion to the room_lighting blueprint.
 * Shows which light layers are on. Tap the card for the next light mode, or
 * the power button to switch the room off. See cards/README.md.
 */
const LAYERS = [
  ["indirect", "Indirect"],
  ["direct", "Direct"],
  ["task", "Task"],
];

const toList = (value) => (value == null ? [] : [].concat(value));

const STYLE = `
  :host { display: block; height: 100%; }
  ha-card {
    display: flex; align-items: center; height: 100%; min-height: 56px;
    box-sizing: border-box; overflow: hidden;
    --room-color: var(--state-inactive-color, #9e9e9e);
  }
  ha-card.on { --room-color: var(--state-light-active-color, #ffc107); }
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
  .state { font-size: 12px; line-height: 16px; }
`;

class RoomLightingCard extends HTMLElement {
  setConfig(config) {
    if (!config.button) throw new Error("Set 'button' to the room's input_button helper");
    this._layers = LAYERS.map(([key, label]) => ({ label, lights: toList(config[key]) }))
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

  _update() {
    const available = (id) => {
      const state = this._hass.states[id]?.state;
      return state !== undefined && state !== "unavailable";
    };
    // Like the blueprint: a layer is on when any of its lights is on.
    const layersOn = this._layers.filter((layer) => layer.lights.some((id) => this._isOn(id)));
    const on = layersOn.length > 0;

    let text = "Off";
    if (!this._layers.some((layer) => layer.lights.some(available))) text = "Unavailable";
    else if (on && this._layers.length > 2 && layersOn.length === this._layers.length) text = "All";
    else if (on) text = layersOn.map((layer) => layer.label).join(" + ");

    this._card.classList.toggle("on", on);
    this._state.textContent = text;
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
