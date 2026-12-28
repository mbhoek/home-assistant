/*
 * Jukebox, the now playing card: cover, title, artist, player name, time left,
 * volume, play/pause, next and a panel to choose music from: the Frisky streams and the player's own
 * sources.
 * A player that is idle for a minute becomes one low row, as tall as a tile:
 * name, play and the panel.
 * Sound from the TV or line-in cannot be paused: that row has the volume
 * instead. Every control keeps its place when the card changes form.
 * With a video player, such as Plex on the TV, the card shows what that plays
 * unless the speaker has music. The volume stays the speaker's.
 *
 * type: custom:jukebox-card
 * entity: media_player.living_room
 * name: Living room                 (optional)
 * video: media_player.living_room_plex   (optional)
 *
 * Party Mode, a low row that plays one choice from the same panel on all Sonos
 * speakers, as one Sonos group:
 *
 * type: custom:jukebox-party-card
 * entities:                         (the first one that is available leads)
 *   - media_player.office
 *   - media_player.living_room
 * name: Party Mode                  (optional)
 * volume: 50                        (optional)
 * auto_hide: true                   (optional: only show the row during a party)
 * memory: input_text.party_volumes  (optional: keeps the volumes from before the party)
 */

const PLAYING = ["playing", "buffering"];
const ACTIVE = [...PLAYING, "paused"];
const PAUSE = 1;
const NEXT_TRACK = 32;
// Endless streams and TV sound: there is no next track
const ENDLESS = /^(x-rincon-mp3radio|x-sonosapi-stream|hls-radio|x-sonos-htastream|x-rincon-stream):/;
const FRISKY = /stream\.(\w+)\.friskyradio\.com/;
const FRISKY_CHANNELS = { frisky: "Frisky", chill: "Chill", deep: "Deep", classics: "Classics" };
const SWITCH_MS = 15000;
// The other speakers join a party when the music has played this long, or after the longest wait
const JOIN_MS = 1000;
const JOIN_MAX_MS = 8000;
// How long the play button shows that the music did not start
const FAILED_MS = 10000;
// How long the full card stays after the player became idle
const IDLE_MS = 60000;
// While you move the slider: the time between two volumes, and how long the speaker gets to report the last one
const VOLUME_MS = 200;
const VOLUME_SETTLE_MS = 2000;
// How long the volume stays in view after it changed, also from somewhere else
const VOLUME_SHOWN_MS = 2000;
const MORPH_MS = 500;
// A cover that is there sooner comes from the browser's cache and does not fade in
const CACHED_MS = 250;
const COVERS = "jukebox-covers";
const SPRING = "cubic-bezier(0.34, 1.4, 0.64, 1)";
const INPUTS = { TV: "mdi:television", "Line-in": "mdi:audio-input-stereo-minijack" };

const STYLE = `
  :host { display: block; position: relative; height: 100%; }
  :host([hidden]) { display: none; }
  ha-card { display: flex; flex-direction: column; height: 100%; box-sizing: border-box; overflow: hidden; }
  .main { flex: 1; display: flex; position: relative; min-height: 96px; }
  [hidden] { display: none !important; }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; cursor: pointer; }
  button:focus-visible, input:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  .cover { flex: 0 0 96px; position: relative; overflow: hidden; display: grid; place-items: center;
    background: var(--secondary-background-color); color: var(--secondary-text-color); --mdc-icon-size: 40px; }
  .cover img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: filter 0.3s; }
  /* The bars move while it plays, also without a cover */
  .bars { position: absolute; left: 6px; bottom: 6px; display: flex; align-items: flex-end; gap: 2px; box-sizing: border-box; width: 24px; height: 22px; padding: 5px;
    border-radius: 6px; background: rgba(0, 0, 0, 0.6); }
  .bars i { flex: 1; height: 100%; border-radius: 1px; background: #fff; transform-origin: bottom; transform: scaleY(0.5); animation: bar 0.9s ease-in-out infinite alternate; }
  .bars i:nth-child(1) { animation-delay: -0.5s; }
  .bars i:nth-child(2) { transform: scaleY(1); animation-duration: 0.7s; }
  .bars i:nth-child(3) { transform: scaleY(0.7); animation-duration: 1.1s; animation-delay: -0.8s; }
  /* The time left of something with an end */
  .time { position: absolute; right: 6px; bottom: 6px; height: 22px; padding: 0 6px; border-radius: 6px; background: rgba(0, 0, 0, 0.6); color: #fff;
    font-size: 12px; font-weight: 500; line-height: 22px; font-variant-numeric: tabular-nums; }
  @keyframes bar { from { transform: scaleY(0.25); } to { transform: scaleY(1); } }
  .body { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: space-between; padding: 8px 6px 7px 16px; }
  /* The title, and below it the artist, which gives way to the player and its status */
  .info { display: grid; grid-template-columns: minmax(0, auto) max-content minmax(0, 1fr); width: calc(100% - 48px); text-align: start; }
  .title, .artist, .name { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .title { grid-column: 1 / -1; width: 0; min-width: 100%; font-size: 16px; font-weight: 500; line-height: 22px; color: var(--primary-text-color); }
  .artist { font-size: 12px; line-height: 19px; color: var(--primary-text-color); }
  .name { font-size: 12px; line-height: 19px; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
  .artist:not(:empty) + .name::before { content: " · "; white-space: pre; }
  .artist:empty, .idle .artist { display: none; }
  .controls { display: flex; align-items: center; }
  .play { flex: 0 0 36px; height: 36px; margin: 0 4px; position: relative; border-radius: 50%; display: grid; place-items: center;
    background: var(--primary-color); color: var(--text-primary-color, #fff); --mdc-icon-size: 22px; }
  .play::after { content: ""; position: absolute; inset: -4px; }
  /* Full colour means that it plays. A paused card is grey, with its controls in soft blue: grey ones look disabled */
  .quiet { --active: color-mix(in srgb, var(--primary-color) 55%, var(--card-background-color, #1c1c1c)); }
  .quiet .cover img { filter: grayscale(1) opacity(0.5); }
  .quiet .cover:has(img:not([hidden])) ha-icon { visibility: hidden; }
  .quiet .title, .quiet .artist { color: var(--secondary-text-color); }
  .quiet .play { background: color-mix(in srgb, var(--primary-color) 20%, transparent); color: var(--primary-color); }
  /* A ring turns around the play button until the music plays */
  .busy::before { content: ""; position: absolute; inset: -4px; border: 2px solid transparent; border-top-color: var(--primary-color); border-right-color: var(--primary-color);
    border-radius: 50%; animation: turn 0.9s linear infinite; }
  /* A ring in the error colour when it did not start: it blinks three times and then stays */
  .failed::before { content: ""; position: absolute; inset: -4px; border: 2px solid var(--error-color, #db4437); border-radius: 50%;
    animation: blink 0.6s ease-in-out 3; }
  @keyframes blink { 50% { opacity: 0; } }
  @keyframes turn { to { transform: rotate(1turn); } }
  /* A speaker that cannot be reached */
  .off .cover, .off .body { opacity: 0.45; }
  .next { flex: 0 0 44px; height: 36px; display: grid; place-items: center; --mdc-icon-size: 28px; }
  /* The colours Frisky uses for its streams */
  [data-channel="frisky"] { --stream: #ff0058; }
  [data-channel="chill"] { --stream: #0278ff; }
  [data-channel="deep"] { --stream: #410cc1; }
  [data-channel="classics"] { --stream: #505050; }
  .volume { flex: 1; min-width: 0; margin-inline-end: 12px; display: flex; align-items: center; gap: 8px; color: var(--secondary-text-color); --mdc-icon-size: 20px; }
  /* The speaker icon switches the sound off and on, and makes way for the volume when it changes */
  .speaker { flex: 0 0 20px; height: 36px; position: relative; display: grid; place-items: center; }
  .speaker::after { content: ""; position: absolute; inset: -4px -6px -4px -12px; }
  .speaker > * { grid-area: 1 / 1; }
  .percent { visibility: hidden; margin: 0 -8px; font-size: 12px; font-weight: 500; color: var(--primary-text-color); }
  .muted { color: var(--primary-text-color); }
  .adjusting .percent, .changed .percent { visibility: visible; }
  .adjusting ha-icon, .changed ha-icon { visibility: hidden; }
  input { flex: 1; min-width: 0; height: 36px; margin: 0; background: none; cursor: pointer; appearance: none; -webkit-appearance: none; }
  input::-webkit-slider-runnable-track { height: 6px; border-radius: 3px;
    background: linear-gradient(to right, var(--active, var(--primary-color)) var(--level), var(--disabled-color, #6f6f6f) var(--level)); }
  input::-webkit-slider-thumb { -webkit-appearance: none; width: 20px; height: 20px; margin-top: -7px; border-radius: 50%; background: var(--active, var(--primary-color)); }
  input::-moz-range-track { height: 6px; border-radius: 3px; background: var(--disabled-color, #6f6f6f); }
  input::-moz-range-progress { height: 6px; border-radius: 3px; background: var(--active, var(--primary-color)); }
  input::-moz-range-thumb { width: 20px; height: 20px; border: 0; border-radius: 50%; background: var(--active, var(--primary-color)); }
  [disabled] { opacity: 0.4; cursor: default; }
  .start { position: absolute; top: 5px; inset-inline-end: 6px; width: 44px; height: 44px; display: grid; place-items: center; border-radius: 50%;
    --mdc-icon-size: 26px; }
  .idle .start { top: calc(50% - 22px); }
  .idle .main { min-height: 54px; align-items: center; }
  .idle .cover { flex-basis: 36px; height: 36px; margin-inline-start: 10px; border-radius: 50%; --mdc-icon-size: 24px; }
  .idle .cover img, .idle .volume, .idle .next { display: none; }
  .idle .body { flex-direction: row; align-items: center; padding: 0 50px 0 10px; }
  .idle.bare .body { padding-right: 10px; }
  .idle .info { display: block; flex: 1; min-width: 0; }
  .idle .title { width: auto; font-size: 14px; line-height: 20px; }
  .idle .name { line-height: 16px; }
  /* The TV or line-in is on: in colour, like music that plays */
  .input .cover { background: color-mix(in srgb, var(--primary-color) 20%, transparent); color: var(--primary-color); }
  /* A long name does not move the volume */
  .input .info { flex: 0 0 auto; width: auto; min-width: 84px; max-width: 45%; }
  .input .name { width: 0; min-width: 100%; }
  .input .controls { flex: 1; min-width: 0; }
  .input .volume { display: flex; margin-inline-end: 4px; }
  .idle .name:empty { display: none; }
  .idle .play { background: none; color: var(--primary-text-color); --mdc-icon-size: 26px; }
  .idle .artist:not(:empty) + .name::before { content: none; }
  /* While it changes form, the content has its new place and the card its own height */
  .morphing .main { flex: none; }
  .morphing .cover img { display: block; }
  .ghost { position: absolute; inset: 0 0 auto; overflow: hidden; pointer-events: none; }
  /* The panel to choose music from */
  dialog { box-sizing: border-box; width: 100%; max-width: 480px; max-height: 85vh; max-height: 85dvh; margin: auto auto 0; padding: 0 16px calc(16px + env(safe-area-inset-bottom));
    border: 0; border-radius: 24px 24px 0 0; overflow: auto; overscroll-behavior: contain;
    background: var(--ha-card-background, var(--card-background-color)); color: var(--primary-text-color); }
  dialog[open] { animation: rise 0.2s ease-out; }
  dialog::backdrop { background: rgba(0, 0, 0, 0.6); }
  @keyframes rise { from { transform: translateY(40px); opacity: 0; } }
  @media (min-width: 600px) { dialog { margin: auto; border-radius: 24px; } }
  @media (prefers-reduced-motion: reduce) { dialog[open], .bars i, .busy::before, .failed::before { animation: none; } .busy::before { border-color: var(--primary-color); } }
  .head { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; justify-content: space-between; margin: 0 -16px; padding: 8px 8px 4px 16px;
    background: inherit; font-size: 18px; font-weight: 500; outline: none; }
  .close { width: 44px; height: 44px; display: grid; place-items: center; color: var(--secondary-text-color); }
  h3 { margin: 12px 0 8px; font-size: 13px; font-weight: 500; color: var(--secondary-text-color); }
  .grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px 10px; }
  .item { min-width: 0; text-align: center; font-size: 12px; line-height: 16px; }
  .art { position: relative; display: grid; place-items: center; aspect-ratio: 1; margin-bottom: 6px; border-radius: 12px; overflow: hidden;
    background: var(--stream, var(--tint)); color: #fff; --mdc-icon-size: 30px; }
  .art img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .item span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .item .show { font-size: 11px; color: var(--secondary-text-color); }
  .item[data-channel] .label { margin-bottom: 2px; padding: 3px 0; border-radius: 8px; background: var(--stream); color: #fff; font-weight: 500; }
  .item.active .art { outline: 2px solid var(--stream, var(--primary-color)); outline-offset: 2px; }
  .inputs { display: flex; gap: 10px; }
  .inputs button { display: flex; align-items: center; gap: 8px; height: 44px; padding: 0 18px 0 14px; border-radius: 12px; font-size: 14px; font-weight: 500;
    background: var(--secondary-background-color); --mdc-icon-size: 22px; }
  .inputs .active { background: var(--primary-color); color: var(--text-primary-color, #fff); }
`;

class JukeboxCard extends HTMLElement {
  setConfig(config) {
    if (!config.entity?.startsWith("media_player.")) {
      throw new Error("Choose a media player as entity");
    }
    this._config = config;
    this._state = this._video = undefined;
    if (this._hass) this.hass = this._hass;
  }

  set hass(hass) {
    this._hass = hass;
    const state = hass.states[this._config?.entity];
    const video = hass.states[this._config?.video];
    if (!this._config || (this._state === state && this._video === video && this._els)) return;
    this._state = state;
    this._video = video;
    if (!this._els) this._build();
    this._render();
  }

  getCardSize() {
    return 2;
  }

  getGridOptions() {
    return { columns: 12, rows: "auto", min_columns: 9 };
  }

  static getStubConfig(hass) {
    return { entity: Object.keys(hass.states).find((id) => id.startsWith("media_player.")) };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "entity", required: true, selector: { entity: { domain: "media_player" } } },
        { name: "name", selector: { text: {} } },
        { name: "video", selector: { entity: { domain: "media_player" } } },
      ],
    };
  }

  _build() {
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${STYLE}</style>
      <ha-card><div class="main">
        <button class="cover" tabindex="-1" aria-hidden="true"><ha-icon></ha-icon><img alt="" hidden><span class="bars" hidden><i></i><i></i><i></i></span><span class="time" hidden></span></button>
        <div class="body">
          <button class="info"><span class="title"></span><span class="artist"></span><span class="name"></span></button>
          <div class="controls">
            <div class="volume"><button class="speaker"><ha-icon icon="mdi:volume-high"></ha-icon><span class="percent"></span></button>
              <input type="range" min="0" max="100" step="5" aria-label="Volume"></div>
            <button class="play"><ha-icon></ha-icon></button>
            <button class="next" aria-label="Next"><ha-icon icon="mdi:skip-next"></ha-icon></button>
          </div>
        </div>
        <button class="start" aria-label="Choose music" aria-haspopup="dialog" hidden><ha-icon icon="mdi:playlist-music"></ha-icon></button>
        </div>
      </ha-card>
      <dialog aria-label="Choose music"></dialog>`;
    const $ = (selector) => root.querySelector(selector);
    this._els = {
      card: $("ha-card"), main: $(".main"), cover: $(".cover"), info: $(".info"), coverIcon: $(".cover ha-icon"), img: $("img"), bars: $(".bars"), title: $(".title"), artist: $(".artist"), name: $(".name"), play: $(".play"),
      playIcon: $(".play ha-icon"), volume: $("input"), mute: $(".speaker"), speaker: $(".speaker ha-icon"), time: $(".time"), percent: $(".percent"),
      next: $(".next"), start: $(".start"), dialog: $("dialog"),
    };
    const { img, play, volume, next } = this._els;
    img.addEventListener("load", () => {
      if (img.hidden && !this._still && performance.now() - this._asked > CACHED_MS) img.animate({ opacity: [0, 1] }, 250);
      img.hidden = false;
    });
    img.addEventListener("error", () => (img.hidden = true));
    for (const el of [$(".cover"), $(".info")]) el.addEventListener("click", () => this._moreInfo());
    play.addEventListener("click", () => this._press());
    next.addEventListener("click", () => this._call("media_next_track"));
    this._els.mute.addEventListener("click", () => this._call("volume_mute", { is_volume_muted: !this._muted }));
    const { start, dialog } = this._els;
    start.addEventListener("click", () => this._choose());
    dialog.addEventListener("close", () => this._lockPage(false));
    dialog.addEventListener("click", (event) => {
      const item = event.target.closest("[data-channel], [data-source], .close");
      if (!item && event.target !== dialog) return;
      dialog.close();
      const { channel, source } = item?.dataset ?? {};
      if (channel || source) this._pick(channel, source);
    });
    const adjusting = (on) => {
      this._dragging = on;
      volume.parentElement.classList.toggle("adjusting", on);
    };
    volume.addEventListener("input", () => {
      adjusting(true);
      this._level(volume.value);
      this._setVolume(volume.value);
    });
    volume.addEventListener("change", () => {
      adjusting(false);
      this._setVolume(volume.value);
    });
    // There is no change event when the slider ends where it started
    for (const type of ["pointerup", "pointercancel", "blur"]) volume.addEventListener(type, () => adjusting(false));
  }

  _press() {
    // The TV still plays until the music starts
    if (this._waiting && this._form === "input") return;
    if (this._retry) return this._retry();
    this._waiting = this._failed = undefined;
    clearTimeout(this._pressTimer);
    this._pressed = this._shown === this._config.entity && !PLAYING.includes(this._state?.state);
    const failed = () => this._pressed && this._fail(() => this._press());
    if (this._pressed) this._pressTimer = setTimeout(failed, SWITCH_MS);
    this._render();
    this._call("media_play_pause", {}, this._shown).catch(failed);
  }

  /** The music did not start: the play button shows it for a while, and tries again when you press it. */
  _fail(again) {
    this._waiting = undefined;
    this._pressed = false;
    const { state, attributes } = this._state ?? {};
    this._failed = { again, played: PLAYING.includes(state) && attributes.media_content_id };
    clearTimeout(this._failTimer);
    this._failTimer = setTimeout(() => {
      this._failed = undefined;
      this._render();
    }, FAILED_MS);
    this._render();
  }

  _pick(channel, source) {
    if (channel) this._switch(channel);
    else this._wait(source, () => this._start(channel, source));
  }

  _start(channel, source) {
    if (!channel) return this._call("select_source", { source });
    return this._call("play_media", {
      media_content_id: `media-source://frisky/${channel}`,
      media_content_type: "music",
    });
  }

  _render() {
    const { title, artist, name, play, playIcon, volume } = this._els;
    const live = this._state;
    const off = !live || live.state === "unavailable";
    if (off || this._started(live)) this._waiting = undefined;
    // A player drops everything before it starts something else: keep the card as it was
    const state = this._waiting ? this._held : live;
    const attributes = state?.attributes ?? {};
    const playing = PLAYING.includes(state?.state);

    const input = playing && INPUTS[attributes.source] ? attributes.source : undefined;
    if (!off && ACTIVE.includes(live.state)) this._afterInput = !!INPUTS[live.attributes.source];
    if (off || INPUTS[live.attributes.source]) this._music = undefined;
    else if (ACTIVE.includes(live.state)) this._music = live.attributes;
    // A player that just became idle keeps the full card for a while, with what it played
    if (!this._waiting) this._recent = this._justIdle(live);
    const content = this._recent && !attributes.media_content_id ? this._music : attributes;
    const loaded = ACTIVE.includes(state?.state) || !!this._recent;
    // A video that plays goes before music that does not
    const music = !input && loaded && (playing || !PLAYING.includes(this._video?.state));
    const video = !off && !music && input !== "Line-in" && ACTIVE.includes(this._video?.state) ? this._video : undefined;
    const idle = !music && !video;
    const shown = video ?? state;
    this._shown = shown?.entity_id;
    const player = this._config.name || attributes.friendly_name || this._config.entity;
    const form = !idle ? "full" : input ? "input" : "idle";
    const before = this._form && this._form !== form && this._snapshot();
    const grows = !idle && this._form !== "full";
    this._form = form;
    this._els.card.classList.toggle("idle", idle);
    this._els.card.classList.toggle("input", idle && !!input);
    this._els.coverIcon.setAttribute("icon", video ? INPUTS.TV : input ? INPUTS[input] : idle ? (off ? "mdi:speaker-off" : "mdi:speaker") : "mdi:music");
    const track = video ? this._episode(video.attributes) : this._track(content);
    title.textContent = (!idle && track.title) || player;
    artist.textContent = track.artist || "";
    this._els.start.hidden = off || !(this._hasFrisky || live.attributes.source_list?.length);
    if (off) this._els.dialog.close();
    // TV sound cannot be paused, a video only when its player allows it
    const control = !!video || !input;
    const runs = PLAYING.includes(shown?.state);
    this._els.card.classList.toggle("quiet", !idle && !runs);
    this._els.bars.hidden = idle || !runs;
    if (off || PLAYING.includes(live.state)) this._pressed = false;
    const busy = !off && !!(this._waiting || this._pressed || track.connecting);
    play.classList.toggle("busy", busy);
    // It may still have started, only late
    if (off || (PLAYING.includes(live.state) && live.attributes.media_content_id !== this._failed?.played)) this._failed = undefined;
    const failed = !busy && !!this._failed;
    play.classList.toggle("failed", failed);
    this._retry = failed && !(runs && control) ? () => {
      const { again } = this._failed;
      this._failed = this._retry = undefined;
      again();
    } : undefined;
    // An unavailable speaker can do nothing: no buttons, and no room kept for them.
    // The TV gets the play button only while music starts, or when that failed
    play.hidden = off || !(control || busy || failed);
    this._els.card.classList.toggle("bare", this._els.start.hidden);
    this._els.card.classList.toggle("off", off);
    playIcon.setAttribute("icon", runs && control ? "mdi:pause" : "mdi:play");
    play.setAttribute("aria-label", runs && control ? "Pause" : failed ? "Try again" : "Play");
    play.disabled = off || (!!video && !(video.attributes.supported_features & PAUSE));
    const level = live?.attributes.volume_level;
    volume.disabled = off || level === undefined;
    const muted = !!live?.attributes.is_volume_muted;
    this._muted = muted;
    this._els.mute.setAttribute("aria-label", muted ? "Sound on" : "Mute");
    this._els.mute.disabled = off || live?.attributes.is_volume_muted === undefined;
    this._els.speaker.setAttribute("icon", muted ? "mdi:volume-off" : "mdi:volume-high");
    this._els.speaker.classList.toggle("muted", muted);
    const percent = Math.round((level ?? 0) * 100);
    // The speaker still reports the volumes from during the move for a moment
    if (percent === this._sent) this._sent = undefined;
    if (level === undefined) this._shownLevel = undefined;
    else if (!this._dragging && this._sent === undefined) this._level(percent);
    // The low row has no cover
    if (!idle) this._cover(video?.attributes ?? content, grows);

    const id = attributes.media_content_id ?? "";
    this._els.next.hidden = !control;
    this._els.next.disabled = off || !!video || !(attributes.supported_features & NEXT_TRACK) || !id || ENDLESS.test(id);
    // Without a title, the player's name is already on the first line
    name.textContent = !idle && track.title ? player : "";
    const left = this._waiting || idle || track.connecting ? undefined : this._left(shown);
    this._els.time.textContent = left ?? "";
    this._els.time.hidden = !left;
    this._tick(left !== undefined);
    if (before) this._morph(before);
  }

  /** "3:12", the time left, while something with an end plays. */
  _left({ state, attributes }) {
    const { media_duration: duration, media_position: position, media_position_updated_at: updated, media_content_id: id } = attributes;
    if (state !== "playing" || !(duration > 0) || position == null || !updated || ENDLESS.test(id)) return undefined;
    // Players report their position now and then, not every second
    const now = position + Math.max(0, Date.now() - Date.parse(updated)) / 1000;
    const left = Math.round(Math.max(0, duration - now));
    if (Number.isNaN(left)) return undefined;
    const two = (number) => String(number).padStart(2, "0");
    const hours = Math.floor(left / 3600);
    const minutes = Math.floor(left / 60) % 60;
    return `${hours ? `${hours}:${two(minutes)}` : minutes}:${two(left % 60)}`;
  }

  /** Counts down between the updates of the player. */
  _tick(on) {
    clearTimeout(this._ticker);
    if (on && this.isConnected) this._ticker = setTimeout(() => this._render(), 1000);
  }

  /** Whether the player became idle less than a minute ago, with music to show for it. */
  _justIdle(live) {
    clearTimeout(this._idleTimer);
    const id = live?.attributes.media_content_id;
    // After the TV, Sonos reports the music from before it again
    if (live?.state !== "idle" || this._afterInput || !(id ? !id.startsWith("x-sonos-htastream:") : this._music)) return false;
    let left = Math.min(IDLE_MS, Date.parse(live.last_changed) + IDLE_MS - Date.now());
    // Not while you are moving the slider
    if (this._dragging && this._form === "full") left = Math.max(left, 1000);
    if (!(left > 0)) return false;
    this._idleTimer = setTimeout(() => this._render(), left + 20);
    return true;
  }

  get _still() {
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  /** Where everything is now, relative to the card. */
  _places() {
    const { card, cover, play, start } = this._els;
    const box = card.getBoundingClientRect();
    const place = (el) => {
      const { left, top, width, height } = el.getBoundingClientRect();
      const { borderRadius, backgroundColor, color } = getComputedStyle(el);
      return { x: left - box.left, y: top - box.top, width, height, style: { borderRadius, backgroundColor, color } };
    };
    return { height: box.height, parts: new Map([cover, play, start].map((el) => [el, place(el)])) };
  }

  /** The card as it looks before it changes form, with a copy that can fade out. */
  _snapshot() {
    const { card, main } = this._els;
    if (!this.isConnected || this._still || document.hidden || !card.offsetHeight) return undefined;
    const places = this._places();
    this._settle();
    const ghost = document.createElement("div");
    ghost.className = `ghost ${card.className}`;
    ghost.inert = true;
    ghost.append(main.cloneNode(true));
    return { ...places, ghost };
  }

  /** Lets the card grow or shrink from its old form into the new one. */
  _morph({ height, parts, ghost }) {
    const { card, info, volume, next, img, coverIcon } = this._els;
    card.classList.add("morphing");
    const after = this._places();
    const moves = [];
    const move = (el, frames, options) =>
      moves.push(el.animate(frames, { duration: MORPH_MS, easing: SPRING, fill: "backwards", ...options }));
    const full = this._form === "full";
    // The cards below move along, so without a bounce. Growing makes room before the controls arrive
    move(card, { height: [`${height}px`, `${after.height}px`] }, { easing: full ? "cubic-bezier(0.1, 0.8, 0.2, 1)" : "cubic-bezier(0.3, 0, 0.2, 1)" });
    for (const [el, to] of after.parts) {
      const from = parts.get(el);
      if (!to.width) continue;
      if (!from.width) {
        move(el, { opacity: [0, 1], transform: ["scale(0.5)", "none"] });
        continue;
      }
      move(el, [
        { transformOrigin: "0 0", transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${from.width / to.width}, ${from.height / to.height})`, ...from.style },
        { transformOrigin: "0 0", transform: "none", ...to.style },
      ]);
      // This part moves itself, so it is not in the copy
      ghost.querySelector(`.${el.className}`).style.visibility = "hidden";
    }
    move(img, { opacity: full ? [0, 1] : [1, 0] }, { duration: 300, easing: "ease-out", fill: "both" });
    move(coverIcon, { opacity: [0, 1] }, { easing: "ease-in" });
    // The new text and controls follow one after the other
    [info, volume.parentElement, next].forEach((el, i) =>
      move(el, { opacity: [0, 1], transform: [`translateY(${full ? 10 : -10}px)`, "none"] }, { duration: 300, delay: 100 + i * 50, easing: "ease-out" }));
    this.shadowRoot.append(ghost);
    move(ghost, { opacity: [1, 0] }, { duration: 160, easing: "ease-out", fill: "both" });
    this._settle = () => {
      this._settle = () => {};
      for (const animation of moves) animation.cancel();
      ghost.remove();
      card.classList.remove("morphing");
    };
    const settle = this._settle;
    Promise.all(moves.map((animation) => animation.finished)).then(settle, () => {});
  }

  _settle() {}

  /** Whether the chosen music plays. */
  _started({ state, attributes: { media_content_id: id, source } }) {
    if (!this._waiting || !PLAYING.includes(state)) return false;
    const now = FRISKY.exec(id)?.[1] ?? (INPUTS[source] && source);
    if (now || FRISKY_CHANNELS[this._waiting] || INPUTS[this._waiting]) return now === this._waiting;
    return id !== this._before;
  }

  get _hasFrisky() {
    return !!this._hass.config?.components.includes("frisky");
  }

  /** Opens the panel with everything the player can start. */
  async _choose() {
    const { dialog } = this._els;
    const { source_list: list = [], source, media_content_id: id, media_channel: station } = this._state.attributes;
    const playing = PLAYING.includes(this._state.state);
    const el = (tag, className, text = "") => Object.assign(document.createElement(tag), { className, textContent: text });
    const icon = (name) => {
      const node = document.createElement("ha-icon");
      node.setAttribute("icon", name);
      return node;
    };
    const item = (name, data, active) => {
      const node = el("button", active ? "item active" : "item");
      const art = el("div", "art");
      // Without a picture, every name has its own colour
      const hue = [...name].reduce((sum, letter) => (sum * 31 + letter.codePointAt(0)) % 360, 0);
      art.style.setProperty("--tint", `hsl(${hue} 50% 40%)`);
      art.append(icon("mdi:music"));
      node.append(art, el("span", "label", name));
      Object.assign(node.dataset, data);
      return node;
    };
    const section = (title, className, items) => {
      if (!items.length) return [];
      const box = el("div", className);
      box.append(...items);
      return [el("h3", "", title), box];
    };
    const picture = (node, url) => {
      if (!node || !url) return;
      const img = el("img");
      img.alt = "";
      img.addEventListener("error", () => img.remove());
      img.src = this._hass.hassUrl(url);
      node.querySelector(".art").append(img);
    };

    const channel = playing && FRISKY.exec(id)?.[1];
    const frisky = this._hasFrisky ? Object.entries(FRISKY_CHANNELS).map(([key, name]) => item(name, { channel: key }, key === channel)) : [];
    const favorites = list.filter((name) => !INPUTS[name]).map((name) => item(name, { source: name }, playing && !channel && name === station));
    const inputs = list.filter((name) => INPUTS[name] && !this._party).map((name) => {
      const node = el("button", playing && name === source ? "active" : "");
      node.append(icon(INPUTS[name]), name);
      node.dataset.source = name;
      return node;
    });
    const head = el("div", "head", this._config.name || this._state.attributes.friendly_name || "");
    // Focus the heading, not the first button
    head.tabIndex = -1;
    head.autofocus = true;
    const close = el("button", "close");
    close.setAttribute("aria-label", "Close");
    close.append(icon("mdi:close"));
    head.append(close);
    dialog.replaceChildren(head, ...section("Frisky", "grid", frisky), ...section("Favorites", "grid", favorites), ...section("Inputs", "inputs", inputs));
    dialog.showModal();
    dialog.scrollTop = 0;
    this._lockPage(true);

    // The pictures follow when they are there
    if (frisky.length) {
      this._friskyStreams().then((streams) => {
        for (const node of frisky) {
          const stream = streams.find((child) => child.media_content_id.endsWith(`/${node.dataset.channel}`));
          picture(node, stream?.thumbnail);
          const show = stream?.title.split(" · ").slice(1).join(" · ");
          if (show) node.append(el("span", "show", show));
        }
      });
    }
    if (favorites.length) {
      for (const { title, thumbnail } of await this._favorites()) picture(favorites.find((node) => node.dataset.source === title), thumbnail);
    }
  }

  /** Keeps the page behind the open panel from scrolling. */
  _lockPage(lock) {
    if (lock === !!this._locked) return;
    this._locked = lock;
    document.documentElement.style.overflow = lock ? "hidden" : "";
  }

  connectedCallback() {
    // The countdown stops while the card is not on the page
    if (this._els) this._render();
  }

  disconnectedCallback() {
    this._tick(false);
    // A panel that disappears with its card does not report that it closes
    this._els?.dialog.close();
    this._lockPage(false);
    this._settle();
  }

  /** The Sonos favorites with their pictures; other players have none. */
  async _favorites() {
    const browse = (type, id) => this._hass.callWS({
      type: "media_player/browse_media", entity_id: this._config.entity, media_content_type: type, media_content_id: id,
    });
    try {
      const { children } = await browse("favorites", "");
      const folders = await Promise.all(children.filter((child) => child.can_expand)
        .map((child) => browse(child.media_content_type, child.media_content_id)));
      return [...children, ...folders.flatMap((folder) => folder.children)];
    } catch {
      return [];
    }
  }

  _switch(channel) {
    const now = ACTIVE.includes(this._state?.state) && FRISKY.exec(this._state.attributes.media_content_id)?.[1];
    if (channel === (this._waiting ?? now)) return;
    this._wait(channel, () => this._start(channel));
  }

  /** Starting takes a few seconds, so show the choice right away. */
  _wait(what, start) {
    if (!this._waiting) this._held = this._state;
    this._waiting = what;
    this._failed = this._retry = undefined;
    this._before = ACTIVE.includes(this._state?.state) ? this._state.attributes.media_content_id : undefined;
    clearTimeout(this._timer);
    const failed = () => this._waiting === what && this._fail(() => this._wait(what, start));
    this._timer = setTimeout(failed, SWITCH_MS);
    this._render();
    start().catch(failed);
  }

  /** The volume follows the slider while you move it, but no faster than a speaker keeps up with. */
  _setVolume(value) {
    this._sent = Number(value);
    clearTimeout(this._sentTimer);
    this._sentTimer = setTimeout(() => {
      this._sent = undefined;
      this._render();
    }, VOLUME_SETTLE_MS);
    this._nextVolume = this._sent;
    if (!this._volumeTimer) this._sendVolume();
  }

  _sendVolume() {
    const value = this._nextVolume;
    this._volumeTimer = this._nextVolume = undefined;
    if (value === undefined) {
      this._lastVolume = undefined;
      return;
    }
    this._volumeTimer = setTimeout(() => this._sendVolume(), VOLUME_MS);
    // Letting go repeats the last position
    if (value === this._lastVolume) return;
    this._lastVolume = value;
    this._call("volume_set", { volume_level: value / 100 });
  }

  _level(value) {
    const { volume, percent } = this._els;
    // Not for the volume the card starts with
    if (this._shownLevel !== undefined && this._shownLevel !== Number(value)) {
      const { classList } = volume.parentElement;
      classList.add("changed");
      clearTimeout(this._changedTimer);
      this._changedTimer = setTimeout(() => classList.remove("changed"), VOLUME_SHOWN_MS);
    }
    this._shownLevel = Number(value);
    percent.textContent = `${value}%`;
    volume.value = value;
    // The slider rounds to its own steps
    volume.style.setProperty("--level", `${volume.value}%`);
  }

  /** The episode with "Series · S04E03" below it, or a film with its year. */
  _episode({ media_title: title, media_series_title: series, media_season: season, media_episode: episode }) {
    if (!series) {
      // Plex adds the year to the title of a film
      const [, film, year] = /^(.+) \((\d{4})\)$/.exec(title) ?? [];
      return film ? { title: film, artist: year } : { title };
    }
    const two = (number) => String(number).padStart(2, "0");
    const number = season != null && episode != null ? `S${two(season)}E${two(episode)}` : "";
    return title ? { title, artist: [series, number].filter(Boolean).join(" · ") } : { title: series, artist: number };
  }

  _track({ media_title: title, media_artist: artist, media_content_id: id }) {
    // Radio loses its title when it stops
    if (!title && FRISKY.test(id)) return this._last?.id === id ? this._last.track : { title: FRISKY_CHANNELS[FRISKY.exec(id)[1]] };
    const track = this._parse(title, artist, id);
    if (!track.connecting) this._last = { id, track };
    return track;
  }

  _parse(title, artist, id) {
    // What Sonos says while a stream is starting
    if (title?.startsWith("ZPSTR_")) return { title: FRISKY_CHANNELS[FRISKY.exec(id)?.[1]], connecting: true };
    if (!title || !FRISKY.test(id)) return { title, artist };
    // Frisky puts its own name and a link around the names of the show and the artist
    const clean = (text = "") => text.split(" | ").filter((part) => !/frisky|tracklist/i.test(part)).join(" · ");
    const show = clean(title) || title;
    // "Artist" by "FRISKY | Show"
    if (/^frisky \| /i.test(artist)) return { title: clean(artist), artist: show };
    // "Show - ArtistName" by "Artist Name"
    const plain = (text) => text.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
    const dash = show.lastIndexOf(" - ");
    const repeated = artist && dash > 0 && plain(show.slice(dash)) === plain(artist);
    return { title: repeated ? show.slice(0, dash) : show, artist };
  }

  /** The low row had no cover: a card that grows does not start with an old one. */
  async _cover({ entity_picture: picture, media_content_id: id, media_title: title }, grows) {
    const { img } = this._els;
    const channel = FRISKY.exec(id)?.[1];
    if (title?.startsWith("ZPSTR_")) {
      if (grows) {
        img.hidden = true;
        this._key = undefined;
      }
      return;
    }
    // Stopped radio keeps the cover it had
    if (!title && channel && this._key?.startsWith(`${channel} `)) return;
    const key = picture || (channel ? `${channel} ${title}` : "");
    if (key === this._key) return;
    this._key = key;
    if (grows) img.hidden = true;
    const show = (cover) => {
      this._asked = performance.now();
      img.src = cover;
    };
    let url = picture && this._hass.hassUrl(picture);
    let known;
    if (!url && channel) {
      // Looking up the cover takes a moment: start with the one this show had before
      known = this._covers[channel]?.title === title ? this._covers[channel]?.url : undefined;
      if (known) show(known);
      url = (await this._friskyStreams()).find((child) => child.media_content_id.endsWith(`/${channel}`))?.thumbnail;
      // Something else may have started in the meantime
      if (key !== this._key) return;
      if (url) this._keepCover(channel, title, url);
      else url = known;
    }
    // The old cover stays until the new one has loaded
    if (url) {
      if (url !== known) show(url);
    } else {
      img.hidden = true;
      img.removeAttribute("src");
    }
  }

  /** The last cover of each Frisky stream, kept in the browser. */
  get _covers() {
    try {
      return JSON.parse(localStorage.getItem(COVERS)) ?? {};
    } catch {
      return {};
    }
  }

  _keepCover(channel, title, url) {
    try {
      localStorage.setItem(COVERS, JSON.stringify({ ...this._covers, [channel]: { title, url } }));
    } catch {
      // Without storage, the cover is looked up every time
    }
  }

  /** The streams with their covers come from our Frisky Radio integration, for any player. */
  async _friskyStreams() {
    try {
      const folder = await this._hass.callWS({
        type: "media_source/browse_media",
        media_content_id: "media-source://frisky",
      });
      return folder.children;
    } catch {
      return [];
    }
  }

  _call(service, data = {}, entity = this._config.entity) {
    return this._hass.callService("media_player", service, { entity_id: entity, ...data });
  }

  _moreInfo() {
    this.dispatchEvent(new CustomEvent("hass-more-info", {
      bubbles: true, composed: true, detail: { entityId: this._config.entity },
    }));
  }
}

const SONOS = (hass, id) => hass.entities?.[id]?.platform === "sonos";

/** One row that plays the same music on all Sonos speakers. Sonos itself groups them and keeps them in sync. */
class JukeboxPartyCard extends JukeboxCard {
  _party = true;
  // Home Assistant keeps the hidden row on the page, so it can still open its panel
  connectedWhileHidden = true;
  // A heading or button opens the panel with the action fire-dom-event and "jukebox: party",
  // or starts the party right away with "source: <name of a Sonos favorite>" as well.
  // With "stop: true" it stops the music and ends the party.
  _onAction = ({ detail }) => {
    if (detail?.jukebox !== "party") return;
    if (detail.stop) this._stop();
    else if (!detail.source) this._moreInfo();
    else if (this._state && !this._waiting) this._pick(undefined, detail.source);
  };

  setConfig(config) {
    if (!Array.isArray(config.entities) || !config.entities.length || !config.entities.every((id) => String(id).startsWith("media_player."))) {
      throw new Error("Choose the media players as entities");
    }
    const volume = config.volume ?? 50;
    if (!(volume >= 0 && volume <= 100)) throw new Error("Choose a volume from 0 to 100");
    this._config = { ...config, volume, name: config.name || "Party Mode" };
    this._states = undefined;
    if (this._hass) this.hass = this._hass;
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    const states = this._config.entities.map((id) => hass.states[id]);
    if (this._els && this._states?.every((state, i) => state === states[i])) return;
    this._states = states;
    this._speakers = states.filter((state) => state && state.state !== "unavailable" && SONOS(hass, state.entity_id));
    // A speaker that follows another one cannot lead the others
    const leads = ({ entity_id: id, attributes: { group_members: group } }) => !group?.length || group[0] === id;
    this._state = this._speakers.find(leads) ?? this._speakers[0];
    this._config.entity = this._state?.entity_id;
    if (!this._els) this._build();
    this._render();
  }

  getCardSize() {
    return 1;
  }

  static getStubConfig(hass) {
    return { entities: Object.keys(hass.states).filter((id) => id.startsWith("media_player.") && SONOS(hass, id)) };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "entities", required: true, selector: { entity: { domain: "media_player", integration: "sonos", multiple: true } } },
        { name: "name", selector: { text: {} } },
        { name: "volume", selector: { number: { min: 0, max: 100, step: 5, unit_of_measurement: "%" } } },
        { name: "auto_hide", selector: { boolean: {} } },
        { name: "memory", selector: { entity: { domain: "input_text" } } },
      ],
    };
  }

  _build() {
    super._build();
    this._els.dialog.addEventListener("close", () => {
      this._open = false;
      this._render();
    });
  }

  connectedCallback() {
    window.addEventListener("ll-custom", this._onAction);
    super.connectedCallback();
  }

  disconnectedCallback() {
    window.removeEventListener("ll-custom", this._onAction);
    super.disconnectedCallback();
  }

  /** The panel is part of the row, so the row has to be there while the panel is open. */
  _choose() {
    if (this._els.dialog.open) return undefined;
    this._open = true;
    this._render();
    return super._choose();
  }

  /** While you edit the dashboard, the row is always there. */
  set preview(preview) {
    this._preview = preview;
    if (this._els) this._render();
  }

  _hide(hidden) {
    if (this.hidden === hidden) return;
    this.hidden = hidden;
    this.dispatchEvent(new CustomEvent("card-visibility-changed", { bubbles: true, composed: true, detail: { value: !hidden } }));
  }

  /** The speakers that play along now. */
  get _guests() {
    const group = this._state?.attributes.group_members ?? [];
    return this._speakers.filter((state) => group.includes(state.entity_id));
  }

  _render() {
    const { card, coverIcon, title, name, play, playIcon, next, start, dialog } = this._els;
    if (!this._state) this._waiting = undefined;
    const guests = this._guests;
    card.classList.add("idle");
    coverIcon.setAttribute("icon", "mdi:party-popper");
    title.textContent = this._config.name;
    name.textContent = this._waiting ? `Starting ${FRISKY_CHANNELS[this._waiting] ?? this._waiting}…`
      : guests.length > 1 ? guests.map((state) => this._room(state)).join(" + ") : "";
    next.hidden = true;
    play.hidden = guests.length < 2;
    playIcon.setAttribute("icon", "mdi:close");
    play.setAttribute("aria-label", "End the party");
    start.hidden = !this._state;
    if (!this._state) dialog.close();
    this._hide(!!this._config.auto_hide && !this._preview && !this._open && !this._waiting && guests.length < 2);
  }

  _room({ entity_id: id, attributes }) {
    const { entities, devices, areas } = this._hass;
    const entity = entities?.[id];
    return areas?.[entity?.area_id ?? devices?.[entity?.device_id]?.area_id]?.name ?? attributes.friendly_name ?? id;
  }

  /** The row has no player of its own to show the details of. */
  _moreInfo() {
    if (this._state) this._choose();
  }

  /** Ends the party: the music goes on where it started, the other speakers stop. */
  _press() {
    this._waiting = undefined;
    const lead = this._state.entity_id;
    this._call("unjoin", {}, this._guests.map((state) => state.entity_id).filter((id) => id !== lead));
  }

  /** Stops the music everywhere and ends the party, also while the other speakers still have to join. */
  async _stop() {
    if (!this._state) return;
    this._turn = undefined;
    this._waiting = undefined;
    this._render();
    const lead = this._state.entity_id;
    const others = this._guests.map((state) => state.entity_id).filter((id) => id !== lead);
    try {
      await this._call("media_pause", {}, lead);
    } finally {
      if (others.length) await this._call("unjoin", {}, others);
    }
  }

  /** Keeps the volumes from before the party in a helper; an automation puts them back. */
  async _remember() {
    const { memory } = this._config;
    if (!memory) return;
    // Such as "media_player.office=0.3 media_player.living_room=0.25", empty when there is no party
    const known = (this._hass.states[memory]?.state ?? "").split(" ").filter((part) => part.includes("="));
    // During a party, only speakers that are new still have their own volume
    const added = this._speakers
      .filter(({ entity_id: id, attributes }) => attributes.volume_level !== undefined && !known.some((part) => part.startsWith(`${id}=`)))
      .map(({ entity_id: id, attributes }) => `${id}=${attributes.volume_level}`);
    const value = [...known, ...added].join(" ");
    try {
      await this._hass.callService("input_text", "set_value", { entity_id: memory, value });
    } catch {
      // The party goes on without
    }
  }

  /** Speakers that join while the music is still loading can stay silent for the whole first song. */
  async _plays(id) {
    const end = Date.now() + JOIN_MAX_MS;
    let since;
    while (Date.now() < end) {
      if (this._hass.states[id]?.state !== "playing") since = undefined;
      else if (Date.now() - (since ??= Date.now()) >= JOIN_MS) return;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  _pick(channel, source) {
    const lead = this._state;
    const others = this._speakers.map((state) => state.entity_id).filter((id) => id !== lead.entity_id);
    const plays = PLAYING.includes(lead.state) && (channel
      ? FRISKY.exec(lead.attributes.media_content_id)?.[1] === channel
      : lead.attributes.media_channel === source);
    this._wait(channel || source, async () => {
      const turn = (this._turn = {});
      try {
        // Music first, so the others never join the sound of the TV
        if (!plays) await this._start(channel, source);
        await this._remember();
        const volume = { volume_level: this._config.volume / 100 };
        await this._call("volume_set", volume, lead.entity_id);
        if (others.length && !plays) await this._plays(lead.entity_id);
        if (turn !== this._turn) return;
        if (others.length) await this._call("volume_set", volume, others);
        if (others.length) await this._call("join", { group_members: others }, lead.entity_id);
      } catch {
        // Home Assistant shows what went wrong
      }
      // It has started when everyone has joined, unless you chose something else in the meantime
      if (turn !== this._turn) return;
      this._waiting = undefined;
      this._render();
    });
  }
}

if (!customElements.get("jukebox-card")) {
  customElements.define("jukebox-card", JukeboxCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "jukebox-card",
    name: "Jukebox",
    description: "Now playing: cover, title, artist, time left, volume, play/pause, next and a panel to choose music.",
  });
  customElements.define("jukebox-party-card", JukeboxPartyCard);
  window.customCards.push({
    type: "jukebox-party-card",
    name: "Jukebox Party Mode",
    description: "Plays one choice on all Sonos speakers, as one group at the same volume.",
  });
}
