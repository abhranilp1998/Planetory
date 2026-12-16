import {
  fetchSolarWind,
  observationStatus,
  MAX_OBSERVATION_AGE,
  ARCHIVED_SOLAR_WIND,
  SOLAR_WIND_FEED,
  SOLAR_WIND_SOURCE,
  SOLAR_WIND_INSTRUMENT,
} from "./observations.js";
const $ = (selector) => document.querySelector(selector);
const utc = (iso) =>
  new Date(iso).toLocaleString("en-GB", {
    timeZone: "UTC",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }) + " UTC";
const cacheKey = "atlas-solar-wind-v1";
function cachedObservation() {
  try {
    const v = JSON.parse(localStorage.getItem(cacheKey));
    if (
      v &&
      v.status !== "archived" &&
      Number.isFinite(Date.parse(v.measuredAt)) &&
      Date.parse(v.measuredAt) <= Date.now() + 60000 &&
      Number.isFinite(v.speedKms) &&
      v.speedKms > 0 &&
      Array.isArray(v.history) &&
      v.history.length <= 60 &&
      v.history.every(
        (row) =>
          Number.isFinite(row.speedKms) &&
          Number.isFinite(Date.parse(row.measuredAt)),
      )
    )
      return v;
  } catch {}
  return null;
}
export class SolarTelemetry {
  constructor(updatePanel) {
    this.updatePanel = updatePanel;
    this.obs = cachedObservation();
    this.state = this.obs ? "Cached" : "Connecting";
    this.paint();
    this.lastCheck = 0;
    this.awake = true;
    document.addEventListener("visibilitychange", () =>
      document.hidden ? this.stop() : this.start(),
    );
    window.addEventListener("pageshow", () => {
      this.awake = true;
      this.start();
    });
    window.addEventListener("pagehide", () => {
      this.awake = false;
      this.stop();
    });
    window.addEventListener("online", () => this.start(true));
    this.start();
  }
  stop() {
    clearTimeout(this.timer);
    clearTimeout(this.expiry);
    this.controller?.abort();
    this.controller = null;
  }
  // A suspended tab can resume after the sample has aged out. The badge
  // must also expire while a replacement request is still in flight.
  checkAge() {
    clearTimeout(this.expiry);
    if (this.state !== "Live") return;
    const now = Date.now();
    if (observationStatus(this.obs, now) === "recent") {
      const remaining = Date.parse(this.obs.measuredAt) + MAX_OBSERVATION_AGE - now;
      this.expiry = setTimeout(() => this.checkAge(), remaining + 1);
    } else {
      this.state = "Delayed";
      this.paint();
      this.updatePanel();
    }
  }
  start(force = false) {
    clearTimeout(this.timer);
    if (document.hidden || !this.awake || this.controller) return;
    this.checkAge();
    const wait = Math.max(0, this.lastCheck + 60000 - Date.now());
    if (wait && !force) {
      this.timer = setTimeout(() => this.start(), wait);
      return;
    }
    this.refresh();
  }
  async refresh() {
    const controller = new AbortController();
    this.controller = controller;
    this.lastCheck = Date.now();
    const timeout = setTimeout(() => controller.abort(), 11000);
    try {
      const v = await fetchSolarWind({ signal: controller.signal });
      if (this.controller !== controller) return;
      if (this.obs && this.obs.status !== "archived" &&
          Date.parse(this.obs.measuredAt) > Date.parse(v.measuredAt)) {
        this.state = "Cached";
        return;
      }
      this.obs = v;
      this.state = observationStatus(v) === "recent" ? "Live" : "Delayed";
      try {
        localStorage.setItem(cacheKey, JSON.stringify(v));
      } catch {}
    } catch {
      if (this.controller !== controller) return;
      if (this.obs && this.obs.status !== "archived") this.state = "Cached";
      else {
        this.obs = ARCHIVED_SOLAR_WIND;
        this.state = "Archive";
      }
    } finally {
      clearTimeout(timeout);
      if (this.controller === controller) {
        this.controller = null;
        this.paint();
        this.updatePanel();
        this.start();
      }
    }
  }
  paint() {
    const o = this.obs;
    $("#signal").dataset.state = this.state;
    $("#signal-state").textContent = this.state;
    $("#signal-speed").textContent = o ? o.speedKms.toFixed(1) : "—";
    $("#signal-stamp").textContent = o
      ? "NOAA · " + utc(o.measuredAt)
      : "NOAA · Solar wind at L1";
    this.chart(o?.history || []);
  }
  chart(rows) {
    const canvas = $("#sparkline"),
      c = canvas.getContext("2d"),
      { width: w, height: h } = canvas;
    c.clearRect(0, 0, w, h);
    if (!rows.length) return;
    const start = Date.parse(rows[0].measuredAt),
      span = Math.max(1, Date.parse(rows.at(-1).measuredAt) - start),
      v = rows.map((p) => p.speedKms),
      lo = Math.min(...v),
      hi = Math.max(...v);
    c.beginPath();
    rows.forEach((p, i) => {
      const x = 2 + ((w - 4) * (Date.parse(p.measuredAt) - start)) / span,
        y = 3 + (h - 6) * (1 - (p.speedKms - lo) / Math.max(1, hi - lo));
      if (
        !i ||
        Date.parse(p.measuredAt) - Date.parse(rows[i - 1].measuredAt) > 180000
      )
        c.moveTo(x, y);
      else c.lineTo(x, y);
    });
    c.strokeStyle = this.state === "Live" ? "#ace4c4" : "#c1abec";
    c.lineWidth = 2;
    c.stroke();
  }
  details() {
    const o = this.obs;
    return {
      description:
        "A spacecraft near the Sun–Earth L1 point samples the upstream solar wind. This reading describes conditions approaching Earth. NOAA issues one-minute plasma measurements.",
      facts: [
        ["Feed status", this.state],
        ["Spacecraft", o?.spacecraft || "Connecting"],
        ["Proton speed", o ? o.speedKms.toFixed(1) + " km/s" : "—"],
        [
          "Proton density",
          Number.isFinite(o?.densityCm3)
            ? o.densityCm3.toFixed(2) + " cm⁻³"
            : "—",
        ],
        ["Measured at", o ? utc(o.measuredAt) : "—"],
        ["Last request", this.lastCheck ? utc(this.lastCheck) : "—"],
      ],
      note: {
        Live: "A quality-checked observation measured within the last 15 minutes.",
        Delayed:
          "The last valid NOAA measurement falls outside the 15-minute live window.",
        Cached:
          "The last successful observation is shown while a newer reading is unavailable.",
        Archive:
          "NOAA could not be reached. This timestamped historical observation is bundled with the atlas.",
        Connecting:
          "Contacting NOAA for the latest quality-checked measurement.",
      }[this.state],
      links: [
        ["NOAA · Real-time solar wind", SOLAR_WIND_SOURCE],
        ["NOAA · One-minute plasma data (JSON)", SOLAR_WIND_FEED],
        ["NOAA · SWFO instruments and data", SOLAR_WIND_INSTRUMENT],
      ],
    };
  }
}
