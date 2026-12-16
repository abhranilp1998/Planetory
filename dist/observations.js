// NOAA's 24-hour, one-minute primary solar-wind observations (spacecraft near L1).
export const SOLAR_WIND_FEED =
  "https://services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json";
export const SOLAR_WIND_SOURCE =
  "https://www.spaceweather.gov/products/solar-wind";
export const SOLAR_WIND_INSTRUMENT =
  "https://www.ncei.noaa.gov/products/space-weather/swfo";

const MINUTE = 60_000;
const UTC_TAG = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(\.\d{1,3})?Z?$/;
const knownSpacecraft = new Map([
  ["SOLAR1", "SOLAR-1"],
  ["DSCOVR", "DSCOVR"],
  ["ACE", "ACE"],
  ["IMAP", "IMAP"],
]);

// The atlas allows a 15-minute reception delay for a one-minute product.
export const MAX_OBSERVATION_AGE = 15 * MINUTE;
export function observationStatus(observation, now = Date.now()) {
  if (observation?.status === "archived") return "archived";
  const age = now - Date.parse(observation?.measuredAt);
  return age >= -MINUTE && age <= MAX_OBSERVATION_AGE ? "recent" : "delayed";
}

export function parseSolarWind(records, now = Date.now()) {
  if (!Array.isArray(records))
    throw new Error("Unexpected NOAA response format.");
  const byTime = new Map();
  for (const row of records) {
    if (
      row?.active !== true ||
      row.overall_quality !== 0 ||
      !Number.isFinite(row.proton_speed) ||
      row.proton_speed <= 0 ||
      typeof row.time_tag !== "string"
    )
      continue;
    const match = UTC_TAG.exec(row.time_tag);
    if (!match) continue;
    // NOAA emits UTC without a suffix. Explicit Z also makes Safari and local time zones agree.
    const timestamp = Date.parse(match[1] + (match[2] || "") + "Z");
    if (!Number.isFinite(timestamp) || timestamp > now + MINUTE) continue;
    const measuredAt = new Date(timestamp).toISOString();
    if (measuredAt.slice(0, 19) !== match[1]) continue;
    byTime.set(timestamp, {
      measuredAt,
      speedKms: row.proton_speed,
      densityCm3:
        Number.isFinite(row.proton_density) && row.proton_density >= 0
          ? row.proton_density
          : null,
      spacecraft: knownSpacecraft.get(row.source) || "NOAA primary spacecraft",
    });
  }
  if (!byTime.size)
    throw new Error("No valid primary solar-wind observations.");
  const times = [...byTime.keys()].sort((a, b) => a - b);
  const latestTime = times[times.length - 1];
  const latest = byTime.get(latestTime);
  const history = times
    .filter((t) => t > latestTime - 60 * MINUTE)
    .map((t) => {
      const { measuredAt, speedKms } = byTime.get(t);
      return { measuredAt, speedKms };
    });
  return { ...latest, history, status: observationStatus(latest, now) };
}

// The caller owns cancellation, refresh scheduling and cached/offline presentation.
export async function fetchSolarWind({ signal } = {}) {
  const response = await fetch(SOLAR_WIND_FEED, {
    signal,
    cache: "no-store",
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!response.ok)
    throw new Error("NOAA returned HTTP " + response.status + ".");
  return parseSolarWind(await response.json());
}

// Actual primary samples retrieved from SOLAR_WIND_FEED on 12 December 2026.
// Always identify this fallback as an archive, including when the sample is young.
export const ARCHIVED_SOLAR_WIND = {
  measuredAt: "2026-12-12T07:11:00.000Z",
  speedKms: 434.5,
  densityCm3: 1.89,
  spacecraft: "SOLAR-1",
  status: "archived",
  history: [426.5, 422.9, 425.4, 428.2, 430.5, 426.5, 434.5].map(
    (speedKms, i) => ({
      measuredAt: new Date(Date.UTC(2026, 11, 12, 7, 5 + i)).toISOString(),
      speedKms,
    }),
  ),
};
