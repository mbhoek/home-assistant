/*
 * Now playing card: cover, title, artist, player name, volume, play/pause, next
 * and a panel to choose music from: the Frisky streams and the player's own
 * sources.
 * A player with nothing loaded is one low row, as tall as a tile: name, play and
 * the panel.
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
  .info { display: grid; grid-template-columns: minmax(0, auto) max-content minmax(0, 1fr); width: calc(100% - 48px); text-align: start; }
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
  /* The colours Frisky uses for its streams */
  [data-channel="frisky"] { --stream: #ff0058; }
  [data-channel="chill"] { --stream: #0278ff; }
  [data-channel="deep"] { --stream: #410cc1; }
  [data-channel="classics"] { --stream: #505050; }
  .volume { flex: 1; min-width: 0; margin-inline-end: 12px; display: flex; align-items: center; gap: 8px; color: var(--secondary-text-color); --mdc-icon-size: 20px; }
  /* The speaker icon makes way for the volume while you adjust it or point at the icon */
  .speaker { flex: 0 0 20px; height: 36px; display: grid; place-items: center; }
  .speaker > * { grid-area: 1 / 1; }
  .percent { visibility: hidden; margin: 0 -8px; font-size: 12px; font-weight: 500; color: var(--primary-text-color); }
  .adjusting .percent, .speaker:hover .percent { visibility: visible; }
  .adjusting ha-icon, .speaker:hover ha-icon { visibility: hidden; }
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
  .idle .start { top: calc(50% - 22px); }
  .idle .main { min-height: 54px; align-items: center; }
  .idle .cover { flex-basis: 36px; height: 36px; margin-inline-start: 10px; border-radius: 50%; --mdc-icon-size: 24px; }
  .idle .cover img, .idle .volume, .idle .next { display: none; }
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
  /* The panel to choose music from */
  dialog { box-sizing: border-box; width: 100%; max-width: 480px; max-height: 85vh; max-height: 85dvh; margin: auto auto 0; padding: 0 16px calc(16px + env(safe-area-inset-bottom));
    border: 0; border-radius: 24px 24px 0 0; overflow: auto; overscroll-behavior: contain;
    background: var(--ha-card-background, var(--card-background-color)); color: var(--primary-text-color); }
  dialog[open] { animation: rise 0.2s ease-out; }
  dialog::backdrop { background: rgba(0, 0, 0, 0.6); }
  @keyframes rise { from { transform: translateY(40px); opacity: 0; } }
  @media (min-width: 600px) { dialog { margin: auto; border-radius: 24px; } }
  @media (prefers-reduced-motion: reduce) { dialog[open] { animation: none; } }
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
    root.innerHTML = `<style>${STYLE}</style>
      <ha-card><div class="main">
        <button class="cover" tabindex="-1" aria-hidden="true"><ha-icon></ha-icon><img alt="" hidden></button>
        <div class="body">
          <button class="info"><span class="title"></span><span class="artist"></span><span class="name"></span></button>
          <div class="controls">
            <label class="volume"><span class="speaker"><ha-icon icon="mdi:volume-high"></ha-icon><span class="percent"></span></span>
              <input type="range" min="0" max="100" step="5" aria-label="Volume"></label>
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
      card: $("ha-card"), coverIcon: $(".cover ha-icon"), img: $("img"), title: $(".title"), artist: $(".artist"), name: $(".name"), play: $(".play"),
      playIcon: $(".play ha-icon"), volume: $("input"), percent: $(".percent"),
      next: $(".next"), start: $(".start"), dialog: $("dialog"),
    };
    const { img, play, volume, next } = this._els;
    img.addEventListener("load", () => (img.hidden = false));
    img.addEventListener("error", () => (img.hidden = true));
    for (const el of [$(".cover"), $(".info")]) el.addEventListener("click", () => this._moreInfo());
    play.addEventListener("click", () => {
      this._waiting = undefined;
      this._call("media_play_pause", {}, this._shown);
    });
    next.addEventListener("click", () => this._call("media_next_track"));
    const { start, dialog } = this._els;
    start.addEventListener("click", () => this._choose());
    dialog.addEventListener("close", () => this._lockPage(false));
    dialog.addEventListener("click", (event) => {
      const item = event.target.closest("[data-channel], [data-source], .close");
      if (!item && event.target !== dialog) return;
      dialog.close();
      const { channel, source } = item?.dataset ?? {};
      if (channel) this._switch(channel);
      else if (source) this._wait(source, () => this._call("select_source", { source }));
    });
    const adjusting = (on) => {
      this._dragging = on;
      volume.parentElement.classList.toggle("adjusting", on);
    };
    volume.addEventListener("input", () => {
      adjusting(true);
      this._level(volume.value);
    });
    volume.addEventListener("change", () => {
      adjusting(false);
      this._call("volume_set", { volume_level: volume.value / 100 });
    });
    // There is no change event when the slider ends where it started
    for (const type of ["pointerup", "pointercancel", "blur"]) volume.addEventListener(type, () => adjusting(false));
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
    artist.textContent = (!this._waiting && track.artist) || "";
    this._els.start.hidden = off || !(this._hasFrisky || live.attributes.source_list?.length);
    if (off) this._els.dialog.close();
    // TV sound cannot be paused, a video only when its player allows it
    const control = !!video || !input;
    const runs = PLAYING.includes(shown?.state);
    play.hidden = !control;
    playIcon.setAttribute("icon", runs ? "mdi:pause" : "mdi:play");
    play.setAttribute("aria-label", runs ? "Pause" : "Play");
    play.disabled = off || (!!video && !(video.attributes.supported_features & PAUSE));
    const level = live?.attributes.volume_level;
    volume.disabled = off || level === undefined;
    if (!this._dragging) this._level(Math.round((level ?? 0) * 100));
    this._cover(video?.attributes ?? attributes);

    const id = attributes.media_content_id ?? "";
    this._els.next.hidden = !control;
    this._els.next.disabled = off || !!video || !(attributes.supported_features & NEXT_TRACK) || !id || ENDLESS.test(id);
    const starting = this._waiting && (FRISKY_CHANNELS[this._waiting] ?? this._waiting);
    name.textContent = starting ? (idle && input ? `${starting}…` : `Starting ${starting}…`)
      : idle ? status : track.connecting ? player : `${player} · ${say(shown)}`;
  }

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
    const inputs = list.filter((name) => INPUTS[name]).map((name) => {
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

  disconnectedCallback() {
    // A panel that disappears with its card does not report that it closes
    this._els?.dialog.close();
    this._lockPage(false);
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
    this._wait(channel, () => this._call("play_media", {
      media_content_id: `media-source://frisky/${channel}`,
      media_content_type: "music",
    }));
  }

  /** Starting takes a few seconds, so show the choice right away. */
  _wait(what, start) {
    if (!this._waiting) this._held = this._state;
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
    const { volume, percent } = this._els;
    percent.textContent = `${value}%`;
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
    if (!url && channel) url = (await this._friskyStreams()).find((child) => child.media_content_id.endsWith(`/${channel}`))?.thumbnail;
    // Something else may have started in the meantime
    if (key !== this._key) return;
    const { img } = this._els;
    // The old cover stays until the new one has loaded
    if (url) img.src = url;
    else {
      img.hidden = true;
      img.removeAttribute("src");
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
    description: "Cover, title, artist, volume, play/pause, next and a panel to choose music.",
  });
}
