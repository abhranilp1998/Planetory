let retrySequence = 0;

// Keep one attempt per asset. Dynamic imports cache failed fetches by URL,
// so an explicit retry must request a fresh URL, including after a reload.
export function modelAsset(url, read) {
  const asset = {
    state: "loading",
    value: null,
    retry() {
      if (asset.state === "unavailable") {
        const separator = url.includes("?") ? "&" : "?";
        start(url + separator + "retry=" + Date.now() + "-" + ++retrySequence);
      }
      return asset.ready;
    },
  };
  function start(path) {
    asset.state = "loading";
    let result;
    try {
      result = read(path);
    } catch (error) {
      result = Promise.reject(error);
    }
    asset.ready = Promise.resolve(result).then(
      (value) => {
        asset.value = value;
        asset.state = value == null ? "unavailable" : "ready";
        return value;
      },
      () => {
        asset.state = "unavailable";
        return null;
      },
    );
  }
  start(url);
  return asset;
}

// Dimensions can arrive before the image can be uploaded as a texture.
export function loadModelImage(url, initialImage = new Image()) {
  let image = initialImage;
  const asset = modelAsset(url, (path) => {
    const img = image ?? new Image();
    image = null;
    img.decoding = "async";
    return new Promise((resolve) => {
      img.onload = async () => {
        try {
          await img.decode?.();
          resolve(
            img.complete && img.naturalWidth && img.naturalHeight ? img : null,
          );
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = path;
    });
  });
  return Object.defineProperty(asset, "image", {
    get: () => asset.value,
  });
}

export function modelNotice(parent, onRetry, focusTarget = parent) {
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
    retry.textContent = "Retry";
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

export function showModelNotice(notice, state, name, x, y) {
  if (!notice) return;
  const { root, message, retry, focusTarget } = notice;
  const previous = root.dataset.state;
  root.dataset.state = state;
  if (retry) retry.hidden = state !== "unavailable";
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
