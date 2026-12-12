// Loaded only when the local sky is opened. All inputs stay in this document.
import {
  Observer,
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
  const rotation = Rotation_EQJ_HOR(date, observer);
  const targets = [];
  let solarAltitude;
  for (const id of objects.get("night-sky").children) {
    const n = objects.get(id);
    let altitude, azimuth, width;
    if (n.coordinates) {
      const { ra, dec, mag } = n.coordinates;
      const v = VectorFromSphere(new Spherical(dec, ra * 15, 1), date);
      const hor = HorizonFromVector(RotateVector(rotation, v), "normal");
      altitude = hor.lat;
      azimuth = hor.lon;
      width = Math.max(16, 36 - mag * 6);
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
  return { date, targets, light: skyLight(solarAltitude), solarAltitude };
}
