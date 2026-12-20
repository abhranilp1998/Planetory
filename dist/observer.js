// Loaded only when the local sky is opened. All inputs stay in this document.
import {
  Observer,
  SearchRiseSet,
  Vector,
  MakeTime,
  Equator,
  Horizon,
  Rotation_EQJ_HOR,
  VectorFromSphere,
  Spherical,
  HorizonFromVector,
  RotateVector,
} from "./vendor/astronomy-2.1.19.js";
import { objects } from "./cosmic-objects.js";

export function skyLight(alt) {
  if (alt >= -0.833) return "Daylight";
  if (alt >= -6) return "Civil twilight";
  if (alt >= -12) return "Nautical twilight";
  if (alt >= -18) return "Astronomical twilight";
  return "Night";
}

// Stars use the catalog's J2000 equatorial coordinates. Solar System targets
// need a fresh topocentric direction (especially significant for the Moon).
export function observe(date, latitude, longitude) {
  const observer = new Observer(latitude, longitude, 0);
  const rotationTime = MakeTime(date);
  const rotation = Rotation_EQJ_HOR(rotationTime, observer);
  function horizonFrom(vector) {
    const hor = HorizonFromVector(RotateVector(rotation, vector), "normal");
    return { altitude: hor.lat, azimuth: hor.lon };
  }
  const targets = [];
  let solarAltitude;
  for (const id of objects.get("night-sky").children) {
    const n = objects.get(id);
    let altitude, azimuth, width;
    if (n.coordinates) {
      const { ra, dec, mag } = n.coordinates;
      const v = VectorFromSphere(new Spherical(dec, ra * 15, 1), rotationTime);
      ({ altitude, azimuth } = horizonFrom(v));
      width = Math.max(16, 36 - (mag ?? 5.8) * 6);
    } else {
      const eq = Equator(n.name, date, observer, true, true);
      const hor = Horizon(date, observer, eq.ra, eq.dec, "normal");
      if (id === "sun")
        solarAltitude = Horizon(date, observer, eq.ra, eq.dec, null).altitude;
      altitude = hor.altitude;
      azimuth = hor.azimuth;
      width = id === "sun" ? 48 : id === "moon" ? 42 : 30;
    }
    if (altitude >= 0) targets.push({ id, altitude, azimuth, width });
  }
  return {
    date,
    targets,
    light: skyLight(solarAltitude),
    solarAltitude,
    horizontal: ([x, y, z]) => horizonFrom(new Vector(x, y, z, rotationTime)),
  };
}

// Search by elapsed time to avoid daylight-saving and local date boundaries.
export function nightEvents(start, latitude, longitude) {
  const observer = new Observer(latitude, longitude, 0);
  const end = +start + 86400000;
  const events = [];
  for (const name of ["Sun","Moon","Mercury","Venus","Mars","Jupiter","Saturn"]) {
    for (const direction of [1,-1]) {
      // A sidereal day can be shorter than 24 h. Include a second crossing.
      let from = start;
      while (+from < end) {
        const found = SearchRiseSet(name, observer, direction, from, (end - from) / 86400000);
        if (!found || +found.date >= end || +found.date < +from) break;
        const date = found.date;
        const sun = Equator("Sun", date, observer, true, true);
        const light = skyLight(Horizon(date, observer, sun.ra, sun.dec, null).altitude);
        events.push({date, name, rising: direction === 1, light});
        from = new Date(+date + 60000);
      }
    }
  }
  return events.sort((a,b) => a.date - b.date);
}
