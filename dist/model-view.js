import { homePose } from "./orientation.js";
import {
  moonRadii,
  moonNote,
  moonSource,
  shapeSource,
} from "./moon-geometry.js";
import { drawMoon, prepareMoon, readyMoonPreview } from "./moon-model.js";
import { Rocks, rockNote, rockSource, isRock } from "./rocks.js";
const rocks = new Rocks();
export const rockModel = isRock;
export function smallModel(n) {
  return !!moonRadii[n.id] || rockModel(n);
}
export function prepareSmall(n, detail = false) {
  if (rockModel(n)) {
    return rocks.prepare(n);
  }
  if (moonRadii[n.id])
    return detail ? prepareMoon(n.id, true) : readyMoonPreview(n.id);
}
export function smallNote(n) {
  return (
    moonNote(n.id) ||
    (rockModel(n)
      ? rockNote(n) ||
        "A rotating shape model with illustrative surface shading."
      : "")
  );
}
export function smallSources(n) {
  if (moonRadii[n.id]) return [moonSource(n.id), shapeSource];
  const src = rockModel(n) && rockSource(n);
  return src ? [src] : [];
}
export function drawSmall(c, n, x, y, r, pose, clock = 0, detail = false) {
  if (!pose) pose = homePose(n.id);
  if (moonRadii[n.id]) return drawMoon(c, n.id, x, y, r, pose, detail);
  return rocks.draw(c, n, x, y, r, pose, clock);
}
