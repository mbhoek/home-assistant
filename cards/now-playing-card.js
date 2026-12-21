/*
 * Now playing card: cover, title, artist, player name, volume, play/pause, next
 * and a list to choose music from: the Frisky streams and the player's own
 * sources.
 * While a Frisky stream plays, it also switches between the Frisky streams.
 * A player with nothing loaded is one low row, as tall as a tile: name, play and
 * the list.
 * Sound from the TV or line-in cannot be paused: that row has the volume
 * instead. Every control keeps its place when the card changes form.
 * With a video player, such as Plex on the TV, the card shows what that plays
 * unless the speaker has music. The volume stays the speaker's.
 *
 * type: custom:now-playing-card
 * entity: media_player.living_room
 * name: Living room                 (optional)
 * video: media_player.living_room_plex   (optional)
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
const INPUTS = { TV: "mdi:television", "Line-in": "mdi:audio-input-stereo-minijack" };

const STYLE = `
  :host { display: block; height: 100%; }
  ha-card { display: flex; flex-direction: column; height: 100%; box-sizing: border-box; overflow: hidden; }
  .main { flex: 1; display: flex; position: relative; min-height: 96px; }
  [hidden] { display: none !important; }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; cursor: pointer; }
  button:focus-visible, input:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  .cover { flex: 0 0 96px; position: relative; display: grid; place-items: center;
    background: var(--secondary-background-color); color: var(--secondary-text-color); --mdc-icon-size: 40px; }
  .cover img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .body { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: space-between; padding: 8px 6px 7px 16px; }
  /* The title, and below it the artist, which gives way to the player and its status */
  .info { display: grid; grid-template-columns: minmax(0, auto) max-content; justify-content: start; width: calc(100% - 48px); text-align: start; }
  .title, .artist, .name { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .title { grid-column: 1 / -1; width: 0; min-width: 100%; font-size: 16px; font-weight: 500; line-height: 22px; color: var(--primary-text-color); }
  .artist { font-size: 12px; line-height: 19px; color: var(--primary-text-color); }
  .name { font-size: 12px; line-height: 19px; color: var(--secondary-text-color); }
  .artist:not(:empty) + .name::before { content: " · "; white-space: pre; }
  .artist:empty, .idle .artist { display: none; }
  .controls { display: flex; align-items: center; }
  .play { flex: 0 0 36px; height: 36px; margin: 0 4px; position: relative; border-radius: 50%; display: grid; place-items: center;
    background: var(--primary-color); color: var(--text-primary-color, #fff); --mdc-icon-size: 22px; }
  .play::after { content: ""; position: absolute; inset: -4px; }
  .next { flex: 0 0 44px; height: 36px; display: grid; place-items: center; --mdc-icon-size: 28px; }
  .channels { display: flex; gap: 6px; padding: 8px; border-top: 1px solid var(--divider-color); }
  .channels button { flex: 1; min-width: 0; height: 40px; border-radius: 12px; font-size: 14px; font-weight: 500;
    background: color-mix(in srgb, var(--stream) 28%, var(--card-background-color)); color: var(--primary-text-color); }
  /* The colours Frisky uses for its streams */
  .channels [data-channel="frisky"] { --stream: #ff0058; }
  .channels [data-channel="chill"] { --stream: #0278ff; }
  .channels [data-channel="deep"] { --stream: #410cc1; }
  .channels [data-channel="classics"] { --stream: #505050; }
  .channels button.active { background: var(--stream); color: #fff; }
  .channels button.waiting { animation: wait 1s ease-in-out infinite alternate; }
  @keyframes wait { to { opacity: 0.45; } }
  @media (prefers-reduced-motion: reduce) { .channels button.waiting { animation: none; } }
  .volume { flex: 1; min-width: 0; margin-inline-end: 12px; display: flex; align-items: center; gap: 8px; color: var(--secondary-text-color); --mdc-icon-size: 20px; }
  input { flex: 1; min-width: 0; height: 36px; margin: 0; background: none; cursor: pointer; appearance: none; -webkit-appearance: none; }
  input::-webkit-slider-runnable-track { height: 6px; border-radius: 3px;
    background: linear-gradient(to right, var(--primary-color) var(--level), var(--disabled-color, #6f6f6f) var(--level)); }
  input::-webkit-slider-thumb { -webkit-appearance: none; width: 20px; height: 20px; margin-top: -7px; border-radius: 50%; background: var(--primary-color); }
  input::-moz-range-track { height: 6px; border-radius: 3px; background: var(--disabled-color, #6f6f6f); }
  input::-moz-range-progress { height: 6px; border-radius: 3px; background: var(--primary-color); }
  input::-moz-range-thumb { width: 20px; height: 20px; border: 0; border-radius: 50%; background: var(--primary-color); }
  [disabled] { opacity: 0.4; cursor: default; }
  .start { position: absolute; top: 5px; inset-inline-end: 6px; width: 44px; height: 44px; display: grid; place-items: center; border-radius: 50%;
    --mdc-icon-size: 26px; }
  .start:focus-within { outline: 2px solid var(--primary-color); }
  .start select { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; font-size: 16px; }
  .start option, .start optgroup { background: var(--card-background-color); color: var(--primary-text-color); }
  .idle .start { top: calc(50% - 22px); }
  .idle .main { min-height: 54px; align-items: center; }
  .idle .cover { flex-basis: 36px; height: 36px; margin-inline-start: 10px; border-radius: 50%; --mdc-icon-size: 24px; }
  .idle .cover img, .idle .volume, .idle .next, .idle .channels { display: none; }
  .idle .body { flex-direction: row; align-items: center; padding: 0 50px 0 10px; }
  .idle .info { display: block; flex: 1; min-width: 0; }
  .idle .title { width: auto; font-size: 14px; line-height: 20px; }
  .idle .name { line-height: 16px; }
  /* A status does not move the volume */
  .input .info { flex: 0 0 auto; width: auto; min-width: 84px; max-width: 45%; }
  .input .name { width: 0; min-width: 100%; }
  .input .controls { flex: 1; min-width: 0; }
  .input .volume { display: flex; margin-inline-end: 4px; }
  .idle .name:empty { display: none; }
  .idle .play { background: none; color: var(--primary-text-color); --mdc-icon-size: 26px; }
  .idle .artist:not(:empty) + .name::before { content: none; }
`;

class NowPlayingCard extends HTMLElement {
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
    const channels = Object.entries(FRISKY_CHANNELS)
      .map(([id, name]) => `<button data-channel="${id}">${name}</button>`).join("");
    root.innerHTML = `<style>${STYLE}</style>
      <ha-card><div class="main">
        <button class="cover" tabindex="-1" aria-hidden="true"><ha-icon></ha-icon><img alt="" hidden></button>
        <div class="body">
          <button class="info"><span class="title"></span><span class="artist"></span><span class="name"></span></button>
          <div class="controls">
            <label class="volume"><ha-icon icon="mdi:volume-high"></ha-icon>
              <input type="range" min="0" max="100" step="5" aria-label="Volume"></label>
            <button class="play"><ha-icon></ha-icon></button>
            <button class="next" aria-label="Next"><ha-icon icon="mdi:skip-next"></ha-icon></button>
          </div>
        </div>
        <label class="start" hidden><ha-icon icon="mdi:playlist-music"></ha-icon><select aria-label="Choose music"></select></label>
        </div>
        <div class="channels" hidden>${channels}</div>
      </ha-card>`;
    const $ = (selector) => root.querySelector(selector);
    this._els = {
      card: $("ha-card"), coverIcon: $(".cover ha-icon"), img: $("img"), title: $(".title"), artist: $(".artist"), name: $(".name"), play: $(".play"),
      playIcon: $(".play ha-icon"), volume: $("input"),
      next: $(".next"), channels: $(".channels"), start: $(".start"), select: $("select"),
    };
    const { img, play, volume, next, channels: row } = this._els;
    img.addEventListener("load", () => (img.hidden = false));
    img.addEventListener("error", () => (img.hidden = true));
    for (const el of [$(".cover"), $(".info")]) el.addEventListener("click", () => this._moreInfo());
    play.addEventListener("click", () => this._call("media_play_pause", {}, this._shown));
    next.addEventListener("click", () => this._call("media_next_track"));
    const { select } = this._els;
    select.addEventListener("change", () => {
      const { channel, source } = select.selectedOptions[0].dataset;
      select.selectedIndex = 0;
      if (channel) this._switch(channel);
      else this._wait(source, () => this._call("select_source", { source }));
    });
    for (const el of row.children) el.addEventListener("click", () => this._switch(el.dataset.channel));
    volume.addEventListener("input", () => {
      this._dragging = true;
      this._level(volume.value);
    });
    volume.addEventListener("change", () => {
      this._dragging = false;
      this._call("volume_set", { volume_level: volume.value / 100 });
    });
  }

  _render() {
    const { title, artist, name, play, playIcon, volume } = this._els;
    const state = this._state;
    const attributes = state?.attributes ?? {};
    const playing = PLAYING.includes(state?.state);
    const off = !state || state.state === "unavailable";

    const input = playing && INPUTS[attributes.source] ? attributes.source : undefined;
    // Paused radio becomes idle, but still has its stream
    const loaded = ACTIVE.includes(state?.state) || (state?.state === "idle" && !!attributes.media_content_id);
    // A video that plays goes before music that does not
    const music = !input && loaded && (playing || !PLAYING.includes(this._video?.state));
    const video = !off && !music && input !== "Line-in" && ACTIVE.includes(this._video?.state) ? this._video : undefined;
    const idle = !music && !video;
    const shown = video ?? state;
    this._shown = shown?.entity_id;
    const player = this._config.name || attributes.friendly_name || this._config.entity;
    const say = (of) => this._hass.formatEntityState(of, of.state === "idle" ? "paused" : of.state);
    // The low row and its icon already say that nothing plays, or the TV
    const status = state && !input && state.state !== "idle" ? say(state) : "";
    this._els.card.classList.toggle("idle", idle);
    this._els.card.classList.toggle("input", idle && !!input);
    this._els.coverIcon.setAttribute("icon", video ? INPUTS.TV : input ? INPUTS[input] : idle ? "mdi:speaker" : "mdi:music");
    const track = video ? this._episode(video.attributes) : this._track(attributes);
    title.textContent = idle ? player : track.title || say(shown);
    artist.textContent = track.artist ?? "";
    this._sources(attributes.source_list, off);
    // TV sound cannot be paused, a video only when its player allows it
    const control = !!video || !input;
    const runs = PLAYING.includes(shown?.state);
    play.hidden = !control;
    playIcon.setAttribute("icon", runs ? "mdi:pause" : "mdi:play");
    play.setAttribute("aria-label", runs ? "Pause" : "Play");
    play.disabled = off || (!!video && !(video.attributes.supported_features & PAUSE));
    volume.disabled = off || attributes.volume_level === undefined;
    if (!this._dragging) this._level(Math.round((attributes.volume_level ?? 0) * 100));
    this._cover(video?.attributes ?? attributes);

    const id = attributes.media_content_id ?? "";
    const channel = FRISKY.exec(id)?.[1];
    this._els.next.hidden = !control;
    this._els.next.disabled = off || !!video || !(attributes.supported_features & NEXT_TRACK) || !id || ENDLESS.test(id);
    this._els.channels.hidden = !channel || !!video;
    if (playing && this._started(channel ?? input, id)) this._waiting = undefined;
    const switching = FRISKY_CHANNELS[this._waiting] && this._waiting;
    // The Frisky row shows a switch between streams itself
    const starting = this._waiting && !(switching && channel) && (FRISKY_CHANNELS[this._waiting] ?? this._waiting);
    name.textContent = starting ? (idle && input ? `${starting}…` : `Starting ${starting}…`)
      : idle ? status : track.connecting ? player : `${player} · ${say(shown)}`;
    for (const el of this._els.channels.children) {
      const active = el.dataset.channel === (switching || channel);
      el.classList.toggle("active", active);
      el.classList.toggle("waiting", active && !!switching);
      el.setAttribute("aria-pressed", active);
    }
  }

  /** Whether the chosen music plays; `now` is the current stream or input. */
  _started(now, id) {
    if (now || FRISKY_CHANNELS[this._waiting] || INPUTS[this._waiting]) return now === this._waiting;
    return id !== this._before;
  }

  /** What the player can start. */
  _sources(list = [], off) {
    const frisky = this._hass.config?.components.includes("frisky")
      ? Object.entries(FRISKY_CHANNELS).map(([channel, name]) => [name, { channel }]) : [];
    const own = (inputs) => list.filter((name) => !!INPUTS[name] === inputs).map((source) => [source, { source }]);
    const groups = [["Frisky", frisky], ["Favorites", own(false)], ["Inputs", own(true)]].filter(([, items]) => items.length);
    this._els.start.hidden = off || !groups.length;
    const key = JSON.stringify(groups);
    // Leave an open list alone
    if (key === this._groups) return;
    this._groups = key;
    this._els.select.replaceChildren(new Option("Choose music", "", true, true), ...groups.map(([label, items]) => {
      const group = document.createElement("optgroup");
      group.label = label;
      group.append(...items.map(([name, data]) => {
        const option = new Option(name);
        Object.assign(option.dataset, data);
        return option;
      }));
      return group;
    }));
    this._els.select.options[0].disabled = true;
  }

  _switch(channel) {
    const now = ACTIVE.includes(this._state?.state) && FRISKY.exec(this._state.attributes.media_content_id)?.[1];
    if (channel === (this._waiting ?? now)) return;
    this._wait(channel, () => this._call("play_media", {
      media_content_id: `media-source://frisky/${channel}`,
      media_content_type: "music",
    }));
  }

  /** Starting takes a few seconds, so show the choice right away. */
  _wait(what, start) {
    this._waiting = what;
    this._before = ACTIVE.includes(this._state?.state) ? this._state.attributes.media_content_id : undefined;
    clearTimeout(this._timer);
    this._timer = setTimeout(() => {
      this._waiting = undefined;
      this._render();
    }, SWITCH_MS);
    this._render();
    start();
  }

  _level(value) {
    const { volume } = this._els;
    volume.value = value;
    // The slider rounds to its own steps
    volume.style.setProperty("--level", `${volume.value}%`);
  }

  /** "Series" with "S4E3 · Episode" below it, or the title of a film. */
  _episode({ media_title: title, media_series_title: series, media_season: season, media_episode: episode }) {
    if (!series) return { title };
    const number = season != null && episode != null ? `S${season}E${episode}` : "";
    return { title: series, artist: [number, title].filter(Boolean).join(" · ") };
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
    if (title?.startsWith("ZPSTR_")) return { title: "Connecting…", connecting: true };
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

  async _cover({ entity_picture: picture, media_content_id: id, media_title: title }) {
    const channel = FRISKY.exec(id)?.[1];
    if (title?.startsWith("ZPSTR_")) return;
    // Stopped radio keeps the cover it had
    if (!title && channel && this._key?.startsWith(`${channel} `)) return;
    const key = picture || (channel ? `${channel} ${title}` : "");
    if (key === this._key) return;
    this._key = key;
    let url = picture && this._hass.hassUrl(picture);
    if (!url && channel) url = await this._friskyCover(channel);
    // Something else may have started in the meantime
    if (key !== this._key) return;
    const { img } = this._els;
    img.hidden = true;
    if (url) img.src = url;
    else img.removeAttribute("src");
  }

  /** The covers come from our Frisky Radio integration, for any player. */
  async _friskyCover(channel) {
    try {
      const folder = await this._hass.callWS({
        type: "media_source/browse_media",
        media_content_id: "media-source://frisky",
      });
      return folder.children.find((child) => child.media_content_id.endsWith(`/${channel}`))?.thumbnail;
    } catch {
      return undefined;
    }
  }

  _call(service, data = {}, entity = this._config.entity) {
    this._hass.callService("media_player", service, { entity_id: entity, ...data });
  }

  _moreInfo() {
    this.dispatchEvent(new CustomEvent("hass-more-info", {
      bubbles: true, composed: true, detail: { entityId: this._config.entity },
    }));
  }
}

if (!customElements.get("now-playing-card")) {
  customElements.define("now-playing-card", NowPlayingCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "now-playing-card",
    name: "Now playing",
    description: "Cover, title, artist, volume, play/pause, next and a music list.",
  });
}
