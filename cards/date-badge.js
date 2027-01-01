/*
 * Date badge: the day, date and time as plain text in a row of dashboard badges.
 * Two small lines, or one full line while the `wide` media query matches.
 * Home Assistant sends the time every minute, so it is the clock of the server
 * and never that of the device. Needs no entity.
 *
 * type: custom:date-badge
 * wide: "(min-width: 1002px)"   # optional
 */

// The server's local time, without a time zone
const SERVER_TIME = "{{ now().strftime('%Y-%m-%dT%H:%M') }}";

const DATE_BADGE_STYLE = `
  :host { display: block; }
  div { height: var(--ha-badge-size, 36px); display: flex; flex-direction: column; justify-content: center; padding-left: 4px; box-sizing: border-box; font-size: 12px; line-height: 16px; white-space: nowrap; font-variant-numeric: tabular-nums; color: var(--primary-text-color); }
  /* Both lines fill the same width, so the text forms a block */
  p { margin: 0; display: flex; justify-content: space-between; white-space: pre; }
  #day { font-weight: 700; margin-right: 3px; }
  #full { display: block; font-size: 14px; line-height: 20px; padding-right: 8px; }
  [hidden] { display: none !important; }
`;

class DateBadge extends HTMLElement {
  setConfig(config) {
    this._query?.removeEventListener("change", this._onWidth);
    this._query = config.wide ? window.matchMedia(config.wide) : undefined;
    if (this.isConnected) this._query?.addEventListener("change", this._onWidth);
    this._show();
  }

  _onWidth = () => this._show();

  set hass(hass) {
    const changed = this._hass?.locale !== hass.locale;
    this._hass = hass;
    this._subscribe();
    if (changed) this._show();
  }

  connectedCallback() {
    this._query?.addEventListener("change", this._onWidth);
    this._pushOthersRight();
    this._subscribe();
    this._show();
  }

  disconnectedCallback() {
    this._query?.removeEventListener("change", this._onWidth);
    this._subscription?.then((unsubscribe) => unsubscribe?.()).catch(() => {});
    this._subscription = undefined;
  }

  // The date on the left and the other badges on the right, at every width. Home
  // Assistant has no setting for this, so it is done on its elements around this one
  _pushOthersRight() {
    const badge = this.parentElement;
    if (badge?.localName !== "hui-badge") return;
    badge.style.marginInlineEnd = "auto";
    const row = badge.getRootNode().host;
    if (row?.localName !== "hui-view-badges") return;
    row.style.minWidth = "100%";
    if (row.parentElement) row.parentElement.style.width = "100%";
  }

  _subscribe() {
    if (this._subscription || !this._hass || !this.isConnected) return;
    this._subscription = this._hass.connection
      .subscribeMessage(
        (message) => {
          if (!message.result) return;
          this._now = message.result;
          this._show();
        },
        { type: "render_template", template: SERVER_TIME },
      )
      .catch((error) => console.error("date-badge: no time from Home Assistant", error));
  }

  _show() {
    // Read as UTC and shown as UTC, so the time zone of the device plays no part
    const now = new Date(`${this._now}Z`);
    if (!this._hass || Number.isNaN(now.getTime())) return;
    if (!this._day) {
      const root = this.attachShadow({ mode: "open" });
      root.innerHTML = `<style>${DATE_BADGE_STYLE}</style><div><p><span id="day"></span><span id="date"></span></p><p id="time"></p><p id="full" hidden><b></b><span></span></p></div>`;
      this._day = root.getElementById("day");
      this._date = root.getElementById("date");
      this._time = root.getElementById("time");
      this._full = root.getElementById("full");
    }
    const { language, time_format: format, date_format: order } = this._hass.locale;
    const hourCycle = { 12: "h12", 24: "h23" }[format];
    const timeZone = "UTC";
    const weekday = now.toLocaleDateString(language, { weekday: "long", timeZone });
    this._day.textContent = weekday.slice(0, 2);
    this._date.textContent = now.getUTCDate();
    const time = now.toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit", hourCycle, timeZone });
    this._time.replaceChildren(
      ...[...time].map((character) => Object.assign(document.createElement("span"), { textContent: character })),
    );
    const month = now.toLocaleDateString(language, { month: "long", timeZone });
    const dayFirst = `${now.getUTCDate()} ${month}`;
    const date =
      { DMY: dayFirst, YMD: dayFirst, MDY: `${month} ${now.getUTCDate()}` }[order] ??
      now.toLocaleDateString(language, { day: "numeric", month: "long", timeZone });
    this._full.firstChild.textContent = weekday;
    this._full.lastChild.textContent = ` ${date} · ${time}`;
    const wide = Boolean(this._query?.matches);
    this._full.hidden = !wide;
    this._day.parentElement.hidden = wide;
    this._time.hidden = wide;
  }
}

if (!customElements.get("date-badge")) customElements.define("date-badge", DateBadge);
