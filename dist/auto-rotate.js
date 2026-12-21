import { bindTouchButton } from "./touch-button.js";
import { icon } from "./icons.js";
import { turn } from "./orientation.js";

// A camera orbit, independent of physical spin, ephemerides and the UTC clock.
// Limit the angular step after tab suspension or a stalled frame.
export const orbitStep = (pose, ms) => turn(pose, Math.min(Math.max(0, ms), 65) * Math.PI / 30000, 0);

export function rotationControls(scene) {
  const key = "atlas.camera.motion";
  let button, eligible, automatic, manual = false;
  let paused = false;
  const read = () => {
    try { paused = sessionStorage.getItem(key) === "paused"; } catch {}
  };
  read();
  function paint(enabled) {
    scene.autoOrbit = Boolean(button && enabled);
    if (!button) return;
    const label = scene.autoOrbit ? "Pause" : "Auto-rotate";
    button.setAttribute("aria-pressed", String(scene.autoOrbit));
    // Keep a stable toggle name and expose the next action even where
    // Explorer shows only the icon. The pressed state tracks the camera.
    button.setAttribute("aria-label", "Auto-rotate camera");
    button.setAttribute("aria-description", scene.autoOrbit
      ? "Pause camera rotation. You can also drag to steer."
      : "Start camera rotation. Drag to steer.");
    button.title = label + " camera orbit · Drag to steer";
    button.innerHTML = icon(scene.autoOrbit ? "pause" : "orbit") + "<span>" + label + "</span>";
  }
  function restore() {
    paint(eligible && automatic && !paused && !manual && !scene.reduced.matches);
  }
  scene.stopAuto = () => {
    manual = true;
    paint(false);
  };
  // Also sample at the next draw. A restored tab can miss the media event.
  let reduced = scene.reduced.matches;
  scene.syncMotion = () => {
    if (reduced === scene.reduced.matches) return;
    reduced = scene.reduced.matches;
    restore();
  };
  scene.reduced.addEventListener("change", scene.syncMotion);
  window.addEventListener("pageshow", event => {
    if (event.persisted) { read(); restore(); }
  });
  return (control, start = true) => {
    button = control;
    eligible = !!control;
    automatic = start;
    manual = false;
    if (button) bindTouchButton(button);
    if (button) button.onclick = () => {
      paused = !!scene.autoOrbit;
      manual = false;
      try {
        if (paused) sessionStorage.setItem(key,"paused");
        else sessionStorage.removeItem(key);
      } catch {}
      paint(!paused);
    };
    restore();
  };
}
