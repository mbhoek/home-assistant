/*
 * Energy today card: what you used today, compared with the same time of day on
 * the past seven days, and a bar per day. As large as Home Assistant's own
 * sensor card with a graph. It only reads the long-term statistics.
 * It also shows hours, such as how long the heating was on.
 *
 * type: custom:energy-today-card
 * entity: sensor.electricity_total   (a meter in kWh that only counts up, or a
 *                                    duration that starts again every day)
 * name: Used today                   (optional)
 * icon: mdi:lightning-bolt           (optional)
 */

const DAYS = 7;
const REFRESH_MS = 5 * 60000;
// Closer than this is "about as usual"
const USUAL_PERCENT = 10;
// Right after midnight there is too little to compare
const MIN_USUAL = { energy: 1, duration: 0.5 };
const HOUR_MS = 3600000;
// How Home Assistant's number formats are written elsewhere
const NUMBERS = { comma_decimal: "en-US", decimal_comma: "de", space_comma: "fr", quote_decimal: "de-CH", system: undefined };

const ENERGY_STYLE = `
  :host { display: block; height: 100%; }
  ha-card { height: 100%; box-sizing: border-box; overflow: hidden; position: relative; }
  button { all: unset; box-sizing: border-box; display: flex; flex-direction: column; width: 100%; height: 100%; min-height: 118px; cursor: pointer; }
  button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: -2px; border-radius: inherit; }
  .header { display: flex; justify-content: space-between; padding: 8px 16px 0; height: 36px; line-height: 40px; }
  .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 16px; font-weight: 500; color: var(--secondary-text-color); }
  ha-icon { color: var(--state-icon-color); --mdc-icon-size: 24px; }
  .value { padding: 0 16px; height: 33px; font-size: 28px; line-height: 33px; color: var(--primary-text-color); white-space: nowrap; }
  .unit { font-size: 16px; color: var(--secondary-text-color); }
  .compare { padding: 0 16px; height: 16px; font-size: 12px; line-height: 16px; color: var(--secondary-text-color); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bars { flex: 1; min-height: 0; display: flex; align-items: flex-end; gap: 4px; margin-top: 2px; padding: 0 16px; }
  .bars i { flex: 1; min-height: 2px; border-radius: 3px 3px 0 0; background: var(--disabled-color, #6f6f6f); opacity: 0.6; }
  .bars i:last-child { background: var(--accent-color); opacity: 1; }
`;

class EnergyTodayCard extends HTMLElement {
  setConfig(config) {
    if (!config.entity?.startsWith("sensor.")) throw new Error("Choose an energy or duration sensor as entity");
    this._config = config;
    this._loaded = false;
    if (this._els) this._labels();
    if (this._hass) this.hass = this._hass;
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config || this._loaded || !this.isConnected) return;
    this._loaded = true;
    if (!this._els) this._build();
    this._refresh();
  }

  connectedCallback() {
    this._loaded = false;
    if (this._hass) this.hass = this._hass;
    this._onVisible = () => {
      if (!document.hidden && Date.now() - this._at > REFRESH_MS) this._refresh();
    };
    document.addEventListener("visibilitychange", this._onVisible);
  }

  disconnectedCallback() {
    clearTimeout(this._timer);
    document.removeEventListener("visibilitychange", this._onVisible);
  }

  getCardSize() {
    return 2;
  }

  getGridOptions() {
    return { columns: 6, rows: 2, min_columns: 6, min_rows: 2 };
  }

  static getStubConfig(hass) {
    return { entity: Object.keys(hass.states).find((id) => hass.states[id].attributes.device_class === "energy") };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "entity", required: true, selector: { entity: { domain: "sensor", device_class: ["energy", "duration"] } } },
        { name: "name", selector: { text: {} } },
        { name: "icon", selector: { icon: {} } },
      ],
    };
  }

  _build() {
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${ENERGY_STYLE}</style>
      <ha-card><button>
        <span class="header"><span class="name"></span><ha-icon></ha-icon></span>
        <span class="value"><span class="number"></span> <span class="unit"></span></span>
        <span class="compare"></span>
        <span class="bars" aria-hidden="true"></span>
      </button></ha-card>`;
    const $ = (selector) => root.querySelector(selector);
    this._els = { name: $(".name"), icon: $("ha-icon"), number: $(".number"), unit: $(".unit"), compare: $(".compare"), bars: $(".bars") };
    $("button").addEventListener("click", () => this.dispatchEvent(new CustomEvent("hass-more-info", {
      bubbles: true, composed: true, detail: { entityId: this._config.entity },
    })));
    this._labels();
  }

  _labels() {
    this._els.name.textContent = this._config.name || "Used today";
    this._els.icon.setAttribute("icon", this._config.icon || "mdi:lightning-bolt");
  }

  async _refresh() {
    clearTimeout(this._timer);
    this._at = Date.now();
    try {
      this._show(await this._load());
    } catch {
      // Keep what is there; the next time may work
      if (!this._els.number.textContent) this._els.number.textContent = "–";
    }
    clearTimeout(this._timer);
    if (this.isConnected) this._timer = setTimeout(() => this._refresh(), REFRESH_MS);
  }

  /** The day and hour of a moment, on the clock of the house. */
  _clock(time) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: this._hass.config.time_zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(time);
    const get = (type) => parts.find((part) => part.type === type).value;
    return { day: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")), minute: Number(get("minute")) };
  }

  async _load() {
    const { entity } = this._config;
    const now = Date.now();
    const read = async (period, start) => (await this._hass.callWS({
      type: "recorder/statistics_during_period", statistic_ids: [entity], period, types: ["change"], units: { energy: "kWh", duration: "h" },
      start_time: new Date(start).toISOString(),
    }))[entity] ?? [];
    const [hours, minutes] = await Promise.all([
      read("hour", now - (DAYS + 2) * 24 * HOUR_MS),
      read("5minute", now - 3 * HOUR_MS),
    ]);
    if (!hours.length && !minutes.length) throw new Error("No statistics yet");
    const clock = this._clock(now);
    // The hour that is running now only has values per five minutes
    const complete = hours.at(-1)?.end ?? 0;
    let today = 0;
    for (const { start, change } of [...hours, ...minutes.filter((row) => row.start >= complete)]) {
      if (this._clock(start).day === clock.day) today += change ?? 0;
    }
    const days = new Map();
    for (const { start, change } of hours) {
      const { day, hour } = this._clock(start);
      if (day === clock.day || change == null) continue;
      if (!days.has(day)) days.set(day, { total: 0, sofar: 0 });
      const sums = days.get(day);
      sums.total += change;
      // Of the hour that is running now, only the part that has passed
      if (hour <= clock.hour) sums.sofar += hour < clock.hour ? change : (change * clock.minute) / 60;
    }
    const past = [...days].sort(([a], [b]) => (a < b ? -1 : 1)).slice(-DAYS).map(([day, sums]) => ({ day, ...sums }));
    return { today, past };
  }

  _show({ today, past }) {
    const { number, unit, compare, bars } = this._els;
    const { language, number_format: format } = this._hass.locale ?? {};
    const hours = this._hass.states[this._config.entity]?.attributes.device_class === "duration";
    const amount = (value) => new Intl.NumberFormat(format in NUMBERS ? NUMBERS[format] : language, {
      minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: format !== "none",
    }).format(value);
    // Written the way Home Assistant does, such as "2h 53m"
    const time = (value) => {
      const minutes = Math.round(Math.max(0, value) * 60);
      return minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
    };
    const write = (value) => (hours ? time(value) : `${amount(value)} kWh`);
    number.textContent = hours ? time(today) : amount(today);
    unit.textContent = hours ? "" : "kWh";

    const usual = past.reduce((sum, day) => sum + day.sofar, 0) / past.length;
    const percent = (today / usual - 1) * 100;
    // A few days are needed to know what is usual
    compare.textContent = past.length < 3 || !(usual >= MIN_USUAL[hours ? "duration" : "energy"]) ? ""
      : Math.abs(percent) < USUAL_PERCENT ? "About as usual"
      : `${Math.round(Math.abs(percent) / 5) * 5}% ${percent > 0 ? "more" : "less"} than usual`;

    const all = [...past.map((day) => day.total), today];
    const most = Math.max(...all, 0.001);
    bars.replaceChildren(...all.map((total, i) => {
      const bar = document.createElement("i");
      bar.style.height = `${Math.max(0, total / most) * 100}%`;
      const day = past[i] && new Date(`${past[i].day}T12:00:00Z`).toLocaleDateString(language, { weekday: "long", timeZone: "UTC" });
      bar.title = `${day ?? "Today"}: ${write(total)}`;
      return bar;
    }));
  }
}

if (!customElements.get("energy-today-card")) {
  customElements.define("energy-today-card", EnergyTodayCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "energy-today-card",
    name: "Energy today",
    description: "What you used today, compared with the same time on the past seven days.",
  });
}
