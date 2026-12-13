// Loaded only when the local sky is opened. All inputs stay in this document.
import {
  Observer,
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
