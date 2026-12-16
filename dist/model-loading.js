let retrySequence = 0;

// Keep one attempt per asset. Dynamic imports cache failed fetches by URL,
// so an explicit retry must request a fresh URL, including after a reload.
export function modelAsset(url, read, timeout = 15000) {
  const asset = {
    state: "loading",
    value: null,
    retrying: false,
    timedOut: false,
    retry() {
      if (asset.state === "unavailable") {
        const separator = url.includes("?") ? "&" : "?";
        start(
          url + separator + "retry=" + Date.now() + "-" + ++retrySequence,
          true,
        );
      }
      return asset.ready;
    },
  };
  let generation = 0;
  function start(path, retrying = false) {
    const attempt = ++generation;
    asset.state = "loading";
    asset.retrying = retrying;
    asset.timedOut = false;
    asset.ready = new Promise((resolve) => {
      const controller = new AbortController();
      let settled = false;
      const deadline = setTimeout(() => {
        asset.timedOut = true;
        finish(null);
        controller.abort();
      }, timeout);
      function finish(value) {
        // A timed-out import may still finish. Keep Retry available at the
        // deadline, but recover automatically until the user starts a new try.
        if (attempt !== generation) return;
        if (settled) {
          if (value != null && asset.state === "unavailable") {
            asset.timedOut = false;
            asset.ready = Promise.resolve(value);
            asset.value = value;
            asset.state = "ready";
          }
          return;
        }
        settled = true;
        clearTimeout(deadline);
        asset.value = value;
        asset.state = value == null ? "unavailable" : "ready";
        asset.retrying = false;
        resolve(value);
      }
      try {
        Promise.resolve(read(path, controller.signal)).then(finish, () =>
          finish(null),
        );
      } catch {
        finish(null);
      }
    });
  }
  start(url);
  return asset;
}

// Dimensions can arrive before the image can be uploaded as a texture.
export function loadModelImage(url, initialImage = new Image()) {
  let image = initialImage;
  const asset = modelAsset(url, (path, signal) => {
    const img = image ?? new Image();
    image = null;
    img.decoding = "async";
    return new Promise((resolve) => {
      function finish(value) {
        img.onload = img.onerror = null;
        signal.removeEventListener("abort", cancel);
        resolve(value);
      }
      function cancel() {
        finish(null);
        img.removeAttribute("src");
      }
      signal.addEventListener("abort", cancel, { once: true });
      img.onload = async () => {
        try {
          await img.decode?.();
          finish(
            img.complete && img.naturalWidth && img.naturalHeight ? img : null,
          );
        } catch {
          finish(null);
        }
      };
      img.onerror = () => finish(null);
      img.src = path;
    });
  });
  return Object.defineProperty(asset, "image", {
    get: () => asset.value,
  });
}

// These two decorative layers account for more bytes than the globe itself.
// Keep the base map and all controls usable with the browser's data saver on.
export function earthOverlay(key) {
  if (globalThis.navigator?.connection?.saveData)
    return { state: "ready", image: null, ready: Promise.resolve(null) };
  const image = new Image();
  image.fetchPriority = "low";
  return loadModelImage("./assets/textures/" + key + ".webp", image);
}

export function modelNotice(
  parent,
  onRetry,
  focusTarget = parent,
  label = "Retry",
) {
  const root = document.createElement("div");
  root.className = "model-notice";
  root.tabIndex = -1;
  root.hidden = true;
  const message = document.createElement("span");
  message.setAttribute("role", "status");
  root.append(message);
  let retry;
  if (onRetry) {
    retry = document.createElement("button");
    retry.type = "button";
    retry.className = "model-retry";
    retry.textContent = label;
    retry.hidden = true;
    retry.onclick = () => {
      if (root.dataset.state !== "unavailable") return;
      // Keep keyboard focus in the viewport while Retry is hidden.
      if (document.activeElement === retry) root.focus({ preventScroll: true });
      onRetry();
    };
    root.append(retry);
  }
  parent.append(root);
  return { root, message, retry, focusTarget };
}

export function textureNotice(parent, onRetry, focusTarget) {
  const notice = modelNotice(parent, onRetry, focusTarget, "Retry HD");
  notice.root.classList.add("model-texture-notice");
  notice.detail = true;
  return notice;
}

export function textureStatus(assets) {
  if (assets.some((asset) => asset?.retrying)) return "loading";
  if (assets.some((asset) => asset?.state === "unavailable")) return "unavailable";
  return assets.some((asset) => asset?.state === "loading") ? "loading" : "ready";
}

export function showModelNotice(notice, state, name, x, y) {
  if (!notice) return;
  const { root, message, retry, focusTarget } = notice;
  const previous = root.dataset.state;
  root.dataset.state = state;
  if (retry) retry.hidden = state !== "unavailable";
  // The preview remains interactive. Expose pending detail immediately but
  // avoid shifting controls for a cached texture or a quick tile swap.
  if (state === "loading" && root.hidden && notice.detail) {
    if (previous !== "loading") notice.since = performance.now();
    if (performance.now() - notice.since < 400) return;
  }
  if (state === "ready") {
    if (!root.hidden) {
      if (document.activeElement === root)
        focusTarget.focus({ preventScroll: true });
      root.hidden = true;
      message.textContent = "";
    }
    return;
  }
  const text =
    state === "loading" ? "Loading " + name + "…" : name + " unavailable";
  if (message.textContent !== text) message.textContent = text;
  root.hidden = false;
  if (
    retry &&
    state === "unavailable" &&
    previous === "loading" &&
    document.activeElement === root
  )
    retry.focus({ preventScroll: true });
  if (x == null || y == null) return;
  const left = Math.round(x) + "px";
  const top = Math.round(y) + "px";
  if (root.style.left !== left) root.style.left = left;
  if (root.style.top !== top) root.style.top = top;
}

// Small chart markers and cards have no room for the full status message.
export function paintModelNotice(ctx, state, x, y, radius) {
  if (state === "ready" || !(radius >= 5)) return;
  ctx.save();
  ctx.fillStyle = state === "loading" ? "#d9b791" : "#e5a097";
  ctx.font = "11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const label =
    radius >= 32
      ? state === "loading"
        ? "Loading…"
        : "Unavailable"
      : state === "loading"
        ? "···"
        : "–";
  ctx.fillText(label, x, y);
  ctx.restore();
}
