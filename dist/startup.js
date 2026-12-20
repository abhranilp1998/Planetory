// Independent of the application graph. Loading this script asynchronously
// also lets a healthy app open if the recovery script itself is interrupted.
const notice = document.getElementById("atlas-startup");
if (notice) {
  const message = notice.querySelector("[role=status]");
  const reload = notice.querySelector("button");
  notice.querySelector("small").hidden = true;
  reload.onclick = () => location.reload();

  function recovery(text) {
    message.textContent = text;
    reload.hidden = false;
  }
  const deadline = setTimeout(() => {
    recovery("Still loading. You can wait or reload this view.");
  }, 8000);
  function failed() {
    clearTimeout(deadline);
    const name = document.getElementById("app") ? "Explorer" : "Deep Sky";
    recovery("Couldn’t open " + name + ". Check your connection and try again.");
  }
  function onError(event) {
    if (event.target instanceof HTMLScriptElement || event instanceof ErrorEvent) failed();
  }
  // A failed module graph still fires load. Cover an error that fired
  // before this independent script arrived, too.
  window.addEventListener("error", onError, true);
  window.addEventListener("load", failed, { once: true });
  notice.addEventListener("atlas:ready", () => {
    clearTimeout(deadline);
    window.removeEventListener("error", onError, true);
    window.removeEventListener("load", failed);
  }, { once: true });
}
