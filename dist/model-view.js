import { homePose } from "./orientation.js";
import {
  moonRadii,
  moonNote,
  moonSources,
} from "./moon-geometry.js";
import {
  drawMoon,
  prepareMoon,
  moonStatus,
  moonDetailStatus,
  retryMoon,
} from "./moon-model.js";
import { Rocks, rockNote, rockSources, isRock } from "./rocks.js";
import { paintModelNotice } from "./model-loading.js";
const rocks = new Rocks();
export const rockModel = isRock;
export function smallModel(n) {
  return !!moonRadii[n.id] || rockModel(n);
}
export function prepareSmall(n, detail = false) {
  if (rockModel(n)) {
    return rocks.prepare(n);
  }
  if (moonRadii[n.id]) return prepareMoon(n.id, detail);
}
export function smallDetailStatus(n) {
  return moonRadii[n.id] ? moonDetailStatus(n.id) : "ready";
}
export function retrySmall(n, detailOnly = false) {
  if (moonRadii[n.id]) retryMoon(n.id, detailOnly);
  else if (!detailOnly && rockModel(n)) return rocks.retry(n);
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
  if (moonRadii[n.id]) return moonSources(n.id);
  return rockModel(n) ? rockSources(n) : [];
}
export function drawSmall(c, n, x, y, r, pose, clock = 0, detail = false, moving = false) {
  const moon = !!moonRadii[n.id];
  const state = moon ? moonStatus(n.id, detail || r > 74) : rocks.status(n);
  if (state !== "ready") {
    if (!detail) paintModelNotice(c, state, x, y, r);
    return state;
  }
  if (!pose) pose = homePose(n.id);
  if (moon) drawMoon(c, n.id, x, y, r, pose, detail, moving);
  else rocks.draw(c, n, x, y, r, pose, clock, moving);
  return "ready";
}
