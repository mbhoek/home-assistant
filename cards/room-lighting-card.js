/*
 * Room lighting card: companion to the room_lighting blueprint.
 * Shows which light layers are on, coloured like the lights. Tap the card for
 * the next light mode; tap the room icon to switch the room off, or, when it
 * is off, all its lights on. See cards/README.md.
 */
// Each layer has its own shape: a ring for indirect (bounced) light, a dot for
// direct light and a square for task light.
const LAYERS = [
  ["indirect", "Indirect", "ring"],
  ["direct", "Direct", "dot"],
  ["task", "Task", "square"],
];
const MOTION_ICON = "mdi:motion-sensor";

// Display colours for white light by colour temperature, from warm orange to
// cool blue, like the Adaptive Lighting colour charts. Physically correct
// conversions make everything above about 4500 K look plain white.
const KELVIN_SCALE = [
  [2000, [255, 138, 18]],
  [2700, [255, 167, 87]],
  [3500, [255, 196, 137]],
  [4300, [255, 222, 186]],
  [5000, [215, 228, 255]],
  [5700, [195, 216, 255]],
  [6500, [160, 195, 255]],
];

const kelvinColor = (kelvin) => {
  const k = Math.min(Math.max(kelvin, KELVIN_SCALE[0][0]), KELVIN_SCALE.at(-1)[0]);
  const i = Math.max(1, KELVIN_SCALE.findIndex(([at]) => at >= k));
  const [[k0, c0], [k1, c1]] = [KELVIN_SCALE[i - 1], KELVIN_SCALE[i]];
  const t = (k - k0) / (k1 - k0);
  return c0.map((v, n) => v + (c1[n] - v) * t);
};

// Raises the saturation of an almost white colour, keeping its hue, so it
// does not turn grey like an off room.
const atLeastSaturation = (rgb, minimum) => {
  const max = Math.max(...rgb), min = Math.min(...rgb);
  if (max === 0 || max === min || (max - min) / max >= minimum) return rgb;
  const newMin = max * (1 - minimum);
  return rgb.map((v) => max - (max - v) * (max - newMin) / (max - min));
};

const toHsl = (rgb) => {
  const [r, g, b] = rgb.map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
};

const fromHsl = (h, s, l) => {
  const a = s * Math.min(l, 1 - l);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return [f(0), f(8), f(4)];
};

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
  ha-card.motion .badge { display: grid; }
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
        <button class="toggle" type="button"><span class="icon"><ha-icon></ha-icon><span class="badge"><ha-icon icon="${MOTION_ICON}"></ha-icon></span></span></button>
        <button class="next" type="button">
          <span class="text"><span class="name"></span><span class="state"></span></span>
        </button>
      </ha-card>
      <span class="probe"></span>`;
    const find = (selector) => this.shadowRoot.querySelector(selector);
    this._card = find("ha-card");
    this._next = find(".next");
    this._toggle = find(".toggle");
    this._state = find(".state");
    this._probe = find(".probe");
    this._name = this._config.name || "Lights";
    find(".name").textContent = this._name;
    find(".icon > ha-icon").setAttribute("icon", this._config.icon || "mdi:lightbulb-group");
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

  // Colour and brightness of the lights that are on: from Adaptive Lighting,
  // unless a light is under manual control or no switch is set, then from the
  // lights themselves.
  _lightLook(onLights) {
    const al = this._config.adaptive_lighting && this._hass.states[this._config.adaptive_lighting];
    const manual = toList(al?.attributes.manual_control);
    if (al?.state === "on" && al.attributes.rgb_color
        && !onLights.some((id) => manual.includes(id))) {
      return {
        rgb: al.attributes.rgb_color,
        kelvin: al.attributes.color_temp_kelvin,
        brightness: (al.attributes.brightness_pct ?? 100) * 2.55,
      };
    }
    const attrs = onLights.map((id) => this._hass.states[id].attributes);
    const kelvins = attrs.filter((a) => a.color_mode === "color_temp" && a.color_temp_kelvin)
      .map((a) => a.color_temp_kelvin);
    const rgbs = attrs.map((a) => a.rgb_color).filter(Boolean);
    const levels = attrs.map((a) => a.brightness).filter((b) => b != null);
    const avg = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;
    return {
      rgb: rgbs.length ? [0, 1, 2].map((i) => Math.round(avg(rgbs.map((c) => c[i])))) : null,
      // Only when all lights that are on show white light.
      kelvin: kelvins.length && kelvins.length === attrs.length ? avg(kelvins) : null,
      brightness: levels.length ? avg(levels) : null,
    };
  }

  // A CSS colour as [r, g, b, alpha], as the browser resolves it in this card.
  _resolve(css) {
    this._probe.style.color = "";
    this._probe.style.color = css;
    const parts = getComputedStyle(this._probe).color.match(/[\d.]+/g);
    return parts && parts.length >= 3 ? [...parts.slice(0, 3).map(Number), parts[3] == null ? 1 : Number(parts[3])] : null;
  }

  // The colour the card shows for the lights: their colour, dimmed with their
  // brightness the way Home Assistant's light tiles do (never below about
  // half). White light shows on the colour temperature scale above; almost
  // white coloured light gets a little more saturation. If that leaves too little contrast with the card background, such
  // as pale light on a light theme, it moves the colour towards black (light
  // theme) or white (dark theme) until icons stand out at 3:1.
  _displayColor(look) {
    let base = null;
    if (look.kelvin) base = atLeastSaturation(kelvinColor(look.kelvin), 0.15);
    else if (look.rgb && Math.max(...look.rgb) !== Math.min(...look.rgb)) base = atLeastSaturation(look.rgb, 0.25);
    else base = this._resolve("var(--state-light-active-color, #ffc107)");
    if (!base) return "";
    const factor = look.brightness != null ? (look.brightness + 245) / 500 : 1;
    let color = base.slice(0, 3).map((v) => v * factor);
    const lum = (c) => {
      const [r, g, b] = c.map((v) => {
        const x = v / 255;
        return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a, b) => {
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    // Changes only the lightness, keeping hue and (up to a point) saturation,
    // so pale colours become clear ones and not grey ones.
    const standOut = (c, bg) => {
      const [h, sat, light] = toHsl(c);
      const darker = lum(bg) > 0.18;
      const keep = Math.min(sat, 0.6);
      for (let l = light; contrast(c, bg) < 3 && l >= 0 && l <= 1; l += darker ? -0.02 : 0.02) {
        c = fromHsl(h, keep, l);
      }
      return c;
    };
    // The same colours in light and dark themes: always made to stand out on
    // white first. Only if that is too dark for the actual card background, as
    // can happen with a dim night setting on a dark theme, is it lightened.
    color = standOut(color, [255, 255, 255]);
    let bg = this._resolve("var(--ha-card-background, var(--card-background-color, #fff))");
    if (bg && bg[3] < 0.5) bg = this._resolve("var(--primary-background-color, #fff)");
    if (bg) color = standOut(color, bg.slice(0, 3));
    return `rgb(${color.map(Math.round).join(",")})`;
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

    // One shape per layer the room has, lit when on. The words stay available
    // as the label.
    let text = "Off";
    if (unavailable) text = "Unavailable";
    else if (on) text = layersOn.map((layer) => layer.label).join(" + ") + (byMotion ? ", switched on by motion" : "");
    this._state.replaceChildren(...(unavailable ? [text] : this._layers.map((layer) => {
      const el = document.createElement("span");
      el.className = `shape ${layer.shape}`;
      el.classList.toggle("active", layersOn.includes(layer));
      return el;
    })));
    this._state.setAttribute("aria-label", text);
    this._state.title = text;

    this._card.classList.toggle("on", on);
    this._card.classList.toggle("motion", byMotion);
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
