/*
 * Christmas card: a small winter scene that works as a button.
 *
 * The tree shows a light. Its bulbs twinkle while the light is on. A tap
 * switches the light, the button in the corner opens its details.
 *
 * type: custom:christmas-card
 * scene: tree
 * entity: light.christmas_tree
 * name: Christmas tree              (optional)
 *
 * The party starts a Sonos favorite in the Party Mode of the Jukebox card,
 * which has to be on the same view. While it plays, the speaker dances and the
 * icon in the corner changes from play to moving bars. Another tap stops the
 * music and ends the party.
 *
 * type: custom:christmas-card
 * scene: party
 * entity: media_player.living_room  (the leading speaker)
 * source: My favorite station
 * name: Christmas party             (optional)
 *
 * Both scenes can go to sleep: the snow stops, the moon and stars come out and
 * the speaker snores. That is while night_entity has the state night_state.
 *
 * night_entity: input_select.house_mode   (optional)
 * night_state: Sleep                      (optional, Sleep by default)
 */

const STARTING_MS = 15000;
const FLAKES = 16;
const STARS = 18;
const BULBS = [
  [50, 27, "r"], [43, 38, "y"], [58, 40, "b"], [36, 50, "g"], [50, 52, "r"], [64, 51, "y"], [40, 63, "b"], [56, 65, "g"],
  [30, 71, "r"], [68, 69, "r"], [47, 77, "y"], [24, 87, "g"], [37, 88, "b"], [61, 82, "b"], [76, 87, "y"], [53, 91, "r"], [68, 93, "g"],
];

const TREE = `<svg viewBox="0 0 100 112" aria-hidden="true">
  <rect x="44" y="94" width="12" height="14" rx="1.5" fill="#6b4226"/>
  <path d="M50 58 88 97H12z" fill="#14603a"/><path d="M50 36 78 74H22z" fill="#1a7546"/><path d="M50 14 70 49H30z" fill="#219055"/>
  <path d="M50 14 57 26 50 29 43 26zM22 74 31 62 38 69zM78 74 69 62 62 69zM12 97 22 87 30 93zM88 97 78 87 70 93z" fill="#fff" opacity=".85"/>
  <path class="star" d="m50 3 2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L50 18.200l-6.100 3.400 1.400-6.800-5.100-4.700 6.900-.800z"/>
  ${BULBS.map(([x, y, color], i) => `<circle class="bulb ${color}" cx="${x}" cy="${y}" r="2.500" style="animation-delay:${-(i * 0.37) % 2.4}s"/>`).join("")}
</svg>`;

const SPEAKER = `<svg viewBox="0 0 100 112" aria-hidden="true">
  <g class="notes"><path d="M14 58v-15l9-2.500v14.500a3.600 3 0 1 1-1.800-2.600v-8.400l-5.400 1.500v12.500a3.600 3 0 1 1-1.800-2.600z"/>
  <path d="M91 23v-15l2-.5c.5 4 4.500 4.500 4.500 9.500-1.200-2.500-3-3.300-4.700-3.500v11.500a3.600 3 0 1 1-1.800-2.600z"/>
  <path d="M80 78v-12l7.500-2v11.600a3 2.500 0 1 1-1.500-2.200v-6.300l-4.500 1.200v9.700a3 2.500 0 1 1-1.500-2.200z"/></g>
  <g class="zzz"><text x="78" y="50" font-size="11">z</text><text x="85" y="38" font-size="14">z</text><text x="91" y="23" font-size="18">z</text></g>
  <g class="box"><rect x="28" y="38" width="44" height="70" rx="8" fill="#23262d"/><rect x="31" y="41" width="38" height="64" rx="6" fill="#343943"/>
  <circle cx="50" cy="57" r="7" fill="#1b1d23"/><circle cx="50" cy="57" r="3" fill="#565d6b"/>
  <circle class="cone" cx="50" cy="84" r="15" fill="#1b1d23"/><circle class="cone" cx="50" cy="84" r="10" fill="#444a57"/><circle class="cone" cx="50" cy="84" r="4" fill="#6b7383"/>
  <path d="M30 37C32 16 48 8 66 13c9 2.500 14 9 15 17-4-5-9-7-14-6 2 4 3 8 3 13z" fill="#e0293a"/><path d="M58 12c5 3 8 7 9 12 5-1 10 1 14 6-1-8-6-14.500-15-17z" fill="#b81c2c"/>
  <rect x="25" y="33" width="50" height="10" rx="5" fill="#fff"/><circle cx="81" cy="33" r="6" fill="#fff"/></g>
</svg>`;

const STYLE = `
  :host { display: block; height: 100%; }
  ha-card { position: relative; height: 100%; min-height: 176px; box-sizing: border-box; overflow: hidden; color: #fff; border: 0; isolation: isolate; }
  ha-card.tree { background: linear-gradient(#0b1d3a, #1d4468 62%, #3a6d8c); }
  ha-card.party { background: linear-gradient(#6d0f1f, #a51c30 62%, #c8404b); }
  button { font: inherit; color: inherit; background: none; border: 0; margin: 0; cursor: pointer; -webkit-tap-highlight-color: transparent; }
  button:focus-visible { outline: 3px solid #ffd766; outline-offset: -4px; border-radius: var(--ha-card-border-radius, 12px); }
  .main { position: absolute; inset: 0; width: 100%; padding: 12px; text-align: left; display: flex; flex-direction: column; z-index: 2; }
  .name { font-size: 14px; font-weight: 600; line-height: 20px; }
  .status { font-size: 12px; line-height: 16px; opacity: .9; min-height: 16px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
  .main:active svg { transform: scale(.96); }
  svg { position: absolute; left: 50%; bottom: 8px; height: 66%; margin-left: -29%; width: 58%; transition: transform .2s; }
  .more { position: absolute; top: 4px; right: 4px; width: 40px; height: 40px; padding: 8px; z-index: 3; --mdc-icon-size: 20px; opacity: .85; }
  .playing { position: absolute; top: 14px; right: 14px; width: 20px; height: 20px; z-index: 3; pointer-events: none; --mdc-icon-size: 20px; }
  .bars { display: none; height: 100%; align-items: flex-end; justify-content: center; gap: 2px; }
  .bars i { width: 4px; height: 100%; border-radius: 1px; background: #ffe6a6; transform-origin: bottom; animation: bar .9s ease-in-out infinite; }
  .bars i:nth-child(2) { animation-delay: -.6s; } .bars i:nth-child(3) { animation-delay: -.3s; }
  .on .bars { display: flex; } .on .playing ha-icon { display: none; }
  .ground { position: absolute; left: -10%; right: -10%; bottom: -22px; height: 44px; border-radius: 50% 50% 0 0; background: #f4f9ff; z-index: 1; }
  .flake { position: absolute; top: -8px; border-radius: 50%; background: #fff; animation: fall linear infinite; pointer-events: none; }
  .sky { position: absolute; inset: 0; opacity: 0; transition: opacity 2s; pointer-events: none; background: linear-gradient(#03060f, #0a1430 60%, #1a2a52); }
  .party .sky { background: linear-gradient(#0a0410, #1f0b27 60%, #3d1738); }
  .sky i { position: absolute; border-radius: 50%; background: #fff; animation: twinkle 4s ease-in-out infinite; }
  .moon { position: absolute; left: 12px; top: 54px; width: 30px; height: 30px; margin: 0; overflow: visible; filter: drop-shadow(0 0 7px #ffeebb99); }
  .main svg, .ground { transition: transform .2s, filter 2s, background 2s; }
  .flake { transition: opacity 2s, visibility 2s; }
  .night .sky { opacity: 1; }
  .night .flake { opacity: 0 !important; visibility: hidden; }
  .night .ground { background: #7f93bb; }
  .night.party .ground { background: #9a86ab; }
  .night .main svg { filter: brightness(.55) saturate(.8); }
  .night.party .main svg { filter: brightness(.75) saturate(.8); }
  .night.on:is(.tree, .party) .main svg { filter: brightness(.9); }
  .zzz { fill: #fff; font-weight: 700; font-style: italic; opacity: 0; transition: opacity 2s; }
  .night:not(.on) .zzz { opacity: 1; }
  .night:not(.on) .zzz text { animation: snore 4.500s ease-in-out infinite; }
  .zzz text:nth-child(2) { animation-delay: .5s !important; } .zzz text:nth-child(3) { animation-delay: 1s !important; }
  .night:not(.on) .box { animation: breathe 4.500s ease-in-out infinite; transform-origin: 50px 108px; }
  .star { fill: #a58d4a; } .bulb { fill: #0e4229; }
  .on .star { fill: #ffd766; filter: drop-shadow(0 0 4px #ffd766); }
  .on .bulb { animation: twinkle 2.4s ease-in-out infinite; }
  .on .r { fill: #ff5a5f; } .on .y { fill: #ffd95a; } .on .b { fill: #6cc4ff; } .on .g { fill: #8dff9a; }
  .on.tree::before { content: ""; position: absolute; z-index: 1; left: 10%; right: 10%; bottom: 0; height: 75%; background: radial-gradient(closest-side, #ffd76655, transparent); }
  .notes { fill: #ffe6a6; opacity: 0; transition: opacity .4s; }
  .on .notes { opacity: 1; } .on .notes path { animation: float 2.2s ease-in-out infinite; }
  .on .notes path:nth-child(2) { animation-delay: -.8s; } .on .notes path:nth-child(3) { animation-delay: -1.500s; }
  .on .box { animation: dance 1.100s ease-in-out infinite; transform-origin: 50px 108px; }
  .cone { transform-origin: 50px 84px; } .on .cone { animation: pump .55s ease-in-out infinite; }
  @keyframes bar { 0%, 100% { transform: scaleY(.35); } 50% { transform: scaleY(.95); } }
  @keyframes fall { to { transform: translate(var(--drift), 260px); } }
  @keyframes twinkle { 50% { opacity: .35; } }
  @keyframes float { 50% { transform: translateY(-6px); } }
  @keyframes dance { 25% { transform: rotate(-2.500deg); } 75% { transform: rotate(2.500deg); } }
  @keyframes breathe { 50% { transform: scale(1.020, 1.035); } }
  @keyframes snore { 0%, 100% { opacity: .15; transform: translateY(4px); } 50% { opacity: 1; transform: translateY(-3px); } }
  @keyframes pump { 50% { transform: scale(1.060); } }
  @media (prefers-reduced-motion: reduce) { *, .flake { animation: none !important; } .flake { top: var(--rest); } }
`;

class ChristmasCard extends HTMLElement {
  setConfig(config) {
    if (!["tree", "party"].includes(config.scene)) throw new Error("Choose the scene: tree or party");
    if (!config.entity) throw new Error("Choose an entity");
    if (config.scene === "party" && !config.source) throw new Error("Choose the Sonos favorite as source");
    this._config = config;
    this._starting = false;
    this._build();
    if (this._hass) this.hass = this._hass;
  }

  set hass(hass) {
    this._hass = hass;
    if (this._card) this._render();
  }

  getCardSize() {
    return 3;
  }

  getGridOptions() {
    return { columns: 6, rows: 3, min_columns: 6, min_rows: 3 };
  }

  static getStubConfig(hass) {
    return { scene: "tree", entity: Object.keys(hass.states).find((id) => id.startsWith("light.")) ?? "" };
  }

  disconnectedCallback() {
    clearTimeout(this._timer);
    this._starting = false;
  }

  _build() {
    const { scene, name } = this._config;
    const root = this.shadowRoot ?? this.attachShadow({ mode: "open" });
    // Only fixed markup here; names and states are set as text
    root.innerHTML = `<style>${STYLE}</style><ha-card class="${scene}">
      <div class="sky"><svg class="moon" viewBox="0 0 30 30" aria-hidden="true"><path d="M19 2a13 13 0 1 0 9 17A11 11 0 0 1 19 2z" fill="#ffeebb"/></svg></div>
      <div class="ground"></div>
      <button class="main"><span class="name"></span><span class="status"></span>${scene === "tree" ? TREE : SPEAKER}</button>
      ${scene === "tree" ? '<button class="more"><ha-icon icon="mdi:tune-variant"></ha-icon></button>'
        : '<div class="playing"><ha-icon icon="mdi:play"></ha-icon><div class="bars"><i></i><i></i><i></i></div></div>'}
    </ha-card>`;
    this._card = root.querySelector("ha-card");
    this._status = root.querySelector(".status");
    root.querySelector(".name").textContent = name || (scene === "tree" ? "Christmas tree" : "Christmas party");
    root.querySelector(".main").addEventListener("click", () => (scene === "tree" ? this._toggle() : this._party()));
    const more = root.querySelector(".more");
    more?.setAttribute("aria-label", "Brightness and effects");
    more?.addEventListener("click", () => this._fire("hass-more-info", { entityId: this._config.entity }));
    const sky = root.querySelector(".sky");
    for (let i = 0; i < STARS; i += 1) {
      const star = document.createElement("i");
      const size = 1 + Math.random() * 1.6;
      star.style.cssText = `left:${Math.random() * 98}%;top:${Math.random() * 70}%;width:${size}px;height:${size}px;animation-delay:${-Math.random() * 4}s`;
      sky.append(star);
    }
    for (let i = 0; i < FLAKES; i += 1) {
      const flake = document.createElement("i");
      const size = 2 + Math.random() * 3;
      const seconds = 6 + Math.random() * 7;
      flake.className = "flake";
      flake.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${size}px;opacity:${0.4 + Math.random() * 0.5};`
        + `animation-duration:${seconds}s;animation-delay:${-Math.random() * seconds}s;--drift:${Math.random() * 30 - 15}px;--rest:${Math.random() * 80}%`;
      this._card.append(flake);
    }
  }

  _render() {
    const state = this._hass.states[this._config.entity];
    const off = !state || ["unavailable", "unknown"].includes(state.state);
    let on;
    let status;
    if (this._config.scene === "tree") {
      const { brightness, effect } = state?.attributes ?? {};
      on = state?.state === "on";
      const parts = [effect && effect !== "off" ? effect[0].toUpperCase() + effect.slice(1) : "", brightness ? `${Math.round(brightness / 2.55)}%` : ""];
      status = on ? parts.filter(Boolean).join(" · ") || "On" : "Off";
    } else {
      const { media_channel: channel, group_members: group } = state?.attributes ?? {};
      const rooms = group?.length ?? 1;
      on = ["playing", "buffering"].includes(state?.state) && channel === this._config.source;
      if (on) this._starting = false;
      status = on ? (rooms > 1 ? `Playing in ${rooms} rooms` : "Playing") : this._starting ? "Starting…" : "";
    }
    const { night_entity: night, night_state: asleep = "Sleep" } = this._config;
    this._on = on;
    this._card.classList.toggle("on", on);
    this._card.classList.toggle("night", !!night && this._hass.states[night]?.state === asleep);
    this._status.textContent = off ? "Unavailable" : status;
  }

  _toggle() {
    this._hass.callService("light", "toggle", { entity_id: this._config.entity });
  }

  /** The Party Mode card listens for this event. */
  _party() {
    if (this._on) {
      this._fire("ll-custom", { jukebox: "party", stop: true });
      return;
    }
    this._starting = true;
    clearTimeout(this._timer);
    this._timer = setTimeout(() => {
      this._starting = false;
      this._render();
    }, STARTING_MS);
    this._render();
    this._fire("ll-custom", { jukebox: "party", source: this._config.source });
  }

  _fire(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { bubbles: true, composed: true, detail }));
  }
}

if (!customElements.get("christmas-card")) {
  customElements.define("christmas-card", ChristmasCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "christmas-card",
    name: "Christmas",
    description: "A Christmas tree for your lights and a dancing speaker for your Christmas station.",
  });
}
