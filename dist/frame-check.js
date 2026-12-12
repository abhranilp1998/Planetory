// Measure the atlas render loop after its idle/active throttle. This does not
// measure physical display refresh, GPU presentation, power or temperature.
export function summarizeFrames(times) {
  const gaps = times
    .slice(1)
    .map((t, i) => Math.round((t - times[i]) * 10) / 10);
  const milliseconds = times.at(-1) - times[0];
  if (!gaps.length || !(milliseconds > 0)) return null;
  return {
    rate: (gaps.length * 1000) / milliseconds,
    seconds: milliseconds / 1000,
    long: gaps.filter((gap) => gap > 50).length,
    longest: Math.max(...gaps),
  };
}

export function frameCheck(scene, dialog) {
  const button = document.createElement("button");
  button.className = "check-start";
  button.textContent = "Run 8-second frame check";
  button.type = "button";
  const notice = document.createElement("aside");
  notice.className = "frame-notice";
  notice.setAttribute("aria-label", "Rendering performance");
  notice.hidden = true;
  const label = document.createElement("strong");
  label.setAttribute("role", "status");
  const details = document.createElement("span");
  const dismiss = document.createElement("button");
  dismiss.type = "button";
  dismiss.textContent = "×";
  dismiss.setAttribute("aria-label", "Dismiss frame check");
  notice.append(label, details, dismiss);
  document.body.append(notice);
  function stop() {
    scene.onDraw = null;
    notice.hidden = true;
  }
  dismiss.onclick = stop;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  window.addEventListener("pagehide", stop);
  button.onclick = () => {
    dialog.close();
    const times = [];
    const size = () => scene.canvas.width + " × " + scene.canvas.height;
    const initialSize = size();
    notice.hidden = false;
    details.textContent = "Drag or zoom as usual. Results stay on this device.";
    label.textContent = "Checking frames…";
    let remaining = 0;
    scene.onDraw = (t) => {
      if (size() !== initialSize) {
        scene.onDraw = null;
        label.textContent = "View size changed";
        details.textContent =
          "Run again in one orientation for comparable results.";
        return;
      }
      times.push(t);
      const elapsed = t - times[0];
      if (elapsed < 8000) {
        const left = Math.ceil((8000 - elapsed) / 1000);
        if (left !== remaining)
          label.textContent = "Checking frames · " + left + "s";
        remaining = left;
        return;
      }
      scene.onDraw = null;
      const { rate, long, longest, seconds } = summarizeFrames(times);
      label.textContent =
        rate.toFixed(1) +
        " draws/s · " +
        long +
        (long === 1 ? " gap" : " gaps") +
        " over 50 ms";
      details.textContent =
        seconds.toFixed(1) +
        " s · " +
        initialSize +
        " canvas · longest gap " +
        longest.toFixed(1) +
        " ms. Idle views draw less often.";
    };
  };
  return button;
}
