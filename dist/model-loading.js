// Report an asset only after its bytes have decoded. An image can expose its
// dimensions before it can be used as a texture.
export function loadModelImage(url, image = new Image()) {
  image.decoding = "async";
  const asset = { state: "loading", image: null };
  asset.ready = new Promise((resolve) => {
    function finish(value) {
      if (asset.state !== "loading") return;
      asset.state = value ? "ready" : "unavailable";
      asset.image = value;
      resolve(value);
    }
    image.onload = async () => {
      try {
        await image.decode?.();
        finish(
          image.complete && image.naturalWidth && image.naturalHeight
            ? image
            : null,
        );
      } catch {
        finish(null);
      }
    };
    image.onerror = () => finish(null);
    image.src = url;
  });
  return asset;
}

export function modelNotice(parent) {
  const notice = document.createElement("div");
  notice.className = "model-notice";
  notice.setAttribute("role", "status");
  notice.hidden = true;
  parent.append(notice);
  return notice;
}

export function showModelNotice(notice, state, name, x, y) {
  if (!notice) return;
  if (state === "ready") {
    if (!notice.hidden) {
      notice.hidden = true;
      notice.textContent = "";
    }
    return;
  }
  notice.dataset.state = state;
  const message =
    state === "loading" ? "Loading " + name + "…" : name + " unavailable";
  if (notice.textContent !== message) notice.textContent = message;
  notice.hidden = false;
  if (x == null || y == null) return;
  notice.style.left = Math.round(x) + "px";
  notice.style.top = Math.round(y) + "px";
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
