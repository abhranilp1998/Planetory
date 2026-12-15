import { chromium, webkit, firefox } from "playwright";

export async function launch(engine, fallback = false) {
  const cpu = ["--disable-gpu", "--disable-webgl"];
  if (engine === "firefox")
    return firefox.launch({
      firefoxUserPrefs: {
        "webgl.disabled": fallback,
        "layers.acceleration.disabled": fallback,
        "gfx.webrender.software": fallback,
      },
    });
  if (engine === "webkit") return webkit.launch();
  return chromium.launch({
    ...(engine === "chrome" ? { channel: "chrome" } : {}),
    args: fallback
      ? cpu
      : engine === "swiftshader"
        ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
        : ["--enable-gpu", "--use-angle=metal"],
  });
}

export async function probe(page) {
  return page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    return gl
      ? gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
      : "no WebGL";
  });
}

// WebKit has no portable Playwright switch for disabling OS compositing.
// Reproduce context creation failure without touching host browser settings.
export async function configure(page, engine, cpu, url) {
  if (cpu && engine === "webkit")
    await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
        return /webgl/.test(kind) ? null : get.call(this, kind, ...args);
      };
    });
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  await page.route("**/*", (route) =>
    route
      .request()
      .url()
      .startsWith(url + "/")
      ? route.continue()
      : route.abort(),
  );
  return errors;
}
