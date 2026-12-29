/*
 * Date badge: the day, date and time as two small lines of plain text in a row
 * of dashboard badges, for a narrow screen where a line of its own takes too
 * much height. It shows the time in Home Assistant's time zone, also when the
 * device is in another one, and needs no entity.
 *
 * type: custom:date-badge
 */

const DATE_BADGE_STYLE = `
  :host { display: block; }
  div { height: var(--ha-badge-size, 36px); display: flex; flex-direction: column; justify-content: center; padding-left: 4px; box-sizing: border-box; font-size: 12px; line-height: 16px; white-space: nowrap; font-variant-numeric: tabular-nums; color: var(--primary-text-color); }
  b { font-weight: 700; }
`;

class DateBadge extends HTMLElement {
  setConfig() {}

  set hass(hass) {
    const changed = this._hass?.locale !== hass.locale || this._hass?.config !== hass.config;
    this._hass = hass;
    if (changed && this.isConnected) this._show();
  }

  connectedCallback() {
    // A phone stops the timer in the background, so also look when it comes back
    this._onVisible = () => {
      if (!document.hidden) this._show();
    };
    document.addEventListener("visibilitychange", this._onVisible);
    this._show();
  }

  disconnectedCallback() {
    document.removeEventListener("visibilitychange", this._onVisible);
    clearTimeout(this._timer);
  }

  _show() {
    clearTimeout(this._timer);
    if (!this._day) {
      const root = this.attachShadow({ mode: "open" });
      root.innerHTML = `<style>${DATE_BADGE_STYLE}</style><div><span><b></b> <span id="date"></span></span><span id="time"></span></div>`;
      this._day = root.querySelector("b");
      this._date = root.getElementById("date");
      this._time = root.getElementById("time");
    }
    const now = new Date();
    const { language, time_format: format } = this._hass?.locale ?? {};
    const timeZone = this._hass?.config?.time_zone;
    const hourCycle = { 12: "h12", 24: "h23" }[format];
    this._day.textContent = now.toLocaleDateString(language, { weekday: "long", timeZone }).slice(0, 2);
    this._date.textContent = now.toLocaleDateString("en", { day: "numeric", timeZone });
    this._time.textContent = now.toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit", hourCycle, timeZone });
    this._timer = setTimeout(() => this._show(), 60000 - (now.getTime() % 60000) + 50);
  }
}

if (!customElements.get("date-badge")) customElements.define("date-badge", DateBadge);
