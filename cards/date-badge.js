/*
 * Date badge: the day, date and time as two small lines of plain text in a row
 * of dashboard badges, for a narrow screen where a line of its own takes too
 * much height. Home Assistant sends the time every minute, so it is the clock of
 * the server and never that of the device. Needs no entity.
 *
 * type: custom:date-badge
 */

// The server's local time, without a time zone
const SERVER_TIME = "{{ now().strftime('%Y-%m-%dT%H:%M') }}";

const DATE_BADGE_STYLE = `
  :host { display: block; }
  div { height: var(--ha-badge-size, 36px); display: flex; flex-direction: column; justify-content: center; padding-left: 4px; box-sizing: border-box; font-size: 12px; line-height: 16px; white-space: nowrap; font-variant-numeric: tabular-nums; color: var(--primary-text-color); }
  /* Both lines fill the same width, so the text forms a block */
  p { margin: 0; display: flex; justify-content: space-between; white-space: pre; }
  #day { font-weight: 700; margin-right: 3px; }
`;

class DateBadge extends HTMLElement {
  setConfig() {}

  set hass(hass) {
    const changed = this._hass?.locale !== hass.locale;
    this._hass = hass;
    this._subscribe();
    if (changed) this._show();
  }

  connectedCallback() {
    // Stay on the left when a wide view header aligns its badges to the right.
    // The space has to be on Home Assistant's own element around this one
    if (this.parentElement?.localName === "hui-badge") this.parentElement.style.marginInlineEnd = "auto";
    this._subscribe();
  }

  disconnectedCallback() {
    this._subscription?.then((unsubscribe) => unsubscribe?.()).catch(() => {});
    this._subscription = undefined;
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
    if (Number.isNaN(now.getTime())) return;
    if (!this._day) {
      const root = this.attachShadow({ mode: "open" });
      root.innerHTML = `<style>${DATE_BADGE_STYLE}</style><div><p><span id="day"></span><span id="date"></span></p><p id="time"></p></div>`;
      this._day = root.getElementById("day");
      this._date = root.getElementById("date");
      this._time = root.getElementById("time");
    }
    const { language, time_format: format } = this._hass.locale;
    const hourCycle = { 12: "h12", 24: "h23" }[format];
    const timeZone = "UTC";
    this._day.textContent = now.toLocaleDateString(language, { weekday: "long", timeZone }).slice(0, 2);
    this._date.textContent = now.getUTCDate();
    const time = now.toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit", hourCycle, timeZone });
    this._time.replaceChildren(
      ...[...time].map((character) => Object.assign(document.createElement("span"), { textContent: character })),
    );
  }
}

if (!customElements.get("date-badge")) customElements.define("date-badge", DateBadge);
