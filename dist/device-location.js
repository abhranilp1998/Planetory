export function validCoordinates(lat, lon) {
  return [lat, lon].every((value, i) => {
    const s = String(value).trim();
    return (
      /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s) &&
      Math.abs(Number(s)) <= (i ? 180 : 90)
    );
  });
}
// This is called exclusively by the explicit location button. Round the fix
// before exposing it to the chart or the coordinate editor.
export function requestLocation(device, select, fail) {
  try {
    if (!device.geolocation) return fail();
    device.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (!validCoordinates(coords.latitude, coords.longitude)) return fail();
        select([
          Number(coords.latitude.toFixed(2)),
          Number(coords.longitude.toFixed(2)),
        ]);
      },
      fail,
      { enableHighAccuracy: false, maximumAge: 300000, timeout: 10000 },
    );
  } catch {
    fail();
  }
}
