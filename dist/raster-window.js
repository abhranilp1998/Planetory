// Compute the visible part of an orthographic model. A tenfold zoom
// should not allocate a hundred times the area of the whole screen.
export function rasterWindow(ctx, x, y, rx, ry, budget, scaleLimit = 2) {
  const matrix = ctx.getTransform?.();
  const aligned =
    matrix && !matrix.b && !matrix.c && matrix.a > 0 && matrix.d > 0;
  let left = x - rx,
    top = y - ry,
    right = x + rx,
    bottom = y + ry;
  if (aligned) {
    left = Math.max(left, -matrix.e / matrix.a);
    top = Math.max(top, -matrix.f / matrix.d);
    right = Math.min(right, (ctx.canvas.width - matrix.e) / matrix.a);
    bottom = Math.min(bottom, (ctx.canvas.height - matrix.f) / matrix.d);
  }
  const w = right - left,
    h = bottom - top;
  if (w <= 0 || h <= 0) return null;
  const scale = Math.min(
    scaleLimit,
    aligned ? Math.max(matrix.a, matrix.d) : 1,
    Math.sqrt(budget / (w * h)),
  );
  const width = Math.max(1, Math.round(w * scale)),
    height = Math.max(1, Math.round(h * scale));
  return {
    left,
    top,
    w,
    h,
    width,
    height,
    u: (left - x) / rx,
    v: (y - top) / ry,
    du: w / rx,
    dv: h / ry,
  };
}
