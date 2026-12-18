import { wheelMotion, wheelPixels, fineWheel } from "./wheel.js";

// Equirectangular source, projected onto the view ray. The horizon and
// directions are approximate, based on the contributor's camera heading.
const vertex = `
attribute vec2 pos;
varying vec2 screen;
void main(){screen=pos;gl_Position=vec4(pos,0.,1.);}`;
const fragment = `
precision highp float;
varying vec2 screen;
uniform vec2 extent, angles;
uniform sampler2D image;
void main(){
  vec2 p=screen*extent;
  float c=cos(angles.y),s=sin(angles.y);
  vec3 ray=normalize(vec3(p.x,p.y*c+s,c-p.y*s));
  float u=fract(.5+(angles.x+atan(ray.x,ray.z))/6.283185307);
  float v=.5-asin(clamp(ray.y,-1.,1.))/3.141592654;
  gl_FragColor=texture2D(image,vec2(u,v));
}`;

export function photoRenderer(canvas, controls) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false });
  if (!gl) throw Error("No photo context");
  const program = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.bindAttribLocation(program, 0, "pos");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error("Shader unavailable");
  gl.useProgram(program);
  const extent = gl.getUniformLocation(program, "extent"),
    angles = gl.getUniformLocation(program, "angles");
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(0);
  let texture, yaw, pitch, zoom, bearing;
  const fingers = new Map();
  const buttons = controls.querySelectorAll("button");
  const wheel = wheelMotion((delta) => {
    if (!texture || !canvas.isConnected) return wheel.cancel();
    zoom *= Math.exp(-delta * 0.002);
    draw();
    if (zoom <= 0.8 || zoom >= 3) wheel.cancel();
  });
  function draw() {
    if (!texture || !canvas.clientWidth || !canvas.clientHeight) return;
    const ratio = Math.min(
      1.6,
      devicePixelRatio,
      Math.sqrt(1600000 / (canvas.clientWidth * canvas.clientHeight)),
    );
    const width = Math.round(canvas.clientWidth * ratio),
      height = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    pitch = Math.min(1.53, Math.max(-1.53, pitch));
    zoom = Math.max(0.8, Math.min(3, zoom));
    for (const button of buttons)
      button.disabled = Number(button.dataset.zoom) < 1 ? zoom <= 0.8 : zoom >= 3;
    const half = 0.86 / zoom / Math.max(0.84, (width / height) * 0.69);
    gl.uniform2f(extent, (half * width) / height, half);
    gl.uniform2f(angles, yaw - bearing, pitch);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    controls.querySelector("output").textContent =
      (((Math.round((yaw * 180) / Math.PI) % 360) + 360) % 360) + "°";
  }
  const resize = new ResizeObserver(draw);
  const span = () => {
    const [a, b] = fingers.values();
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  };
  canvas.onpointerdown = (e) => {
    if (!texture || e.button !== 0 || fingers.size >= 2) return;
    wheel.cancel();
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, e);
  };
  canvas.onpointermove = (e) => {
    const last = fingers.get(e.pointerId);
    if (!last) return;
    const before = fingers.size === 2 ? span() : 0;
    fingers.set(e.pointerId, e);
    if (fingers.size === 1) {
      const sensitivity =
        1.4 / (zoom * Math.min(canvas.clientWidth, canvas.clientHeight));
      yaw -= (e.clientX - last.clientX) * sensitivity;
      pitch += (e.clientY - last.clientY) * sensitivity;
    } else if (before > 0) zoom *= span() / before;
    draw();
  };
  canvas.onlostpointercapture = canvas.onpointerup = canvas.onpointercancel =
    (e) => fingers.delete(e.pointerId);
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (!texture || fingers.size) return;
      const delta = wheelPixels(e, canvas.clientHeight);
      if (!delta) return;
      if (delta > 0 ? zoom <= 0.8 : zoom >= 3) return;
      e.preventDefault();
      wheel.push(delta, undefined, fineWheel(e));
    },
    { passive: false },
  );
  const increment = (factor) => wheel.push(-Math.log(factor) / 0.002);
  canvas.onkeydown = (e) => {
    if (
      e.ctrlKey || e.metaKey || e.altKey ||
      !["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "+", "=", "-"].includes(
        e.key,
      )
    )
      return;
    e.preventDefault();
    yaw += e.key === "ArrowLeft" ? -0.15 : e.key === "ArrowRight" ? 0.15 : 0;
    pitch += e.key === "ArrowUp" ? 0.15 : e.key === "ArrowDown" ? -0.15 : 0;
    if (["+", "=", "-"].includes(e.key))
      return increment(e.key === "-" ? 0.8 : 1.25);
    draw();
  };
  for (const button of buttons)
    button.onclick = () => increment(Number(button.dataset.zoom));
  return {
    show(image, view, azimuth) {
      if (
        gl.isContextLost() ||
        image.width !== 2 * image.height ||
        image.width > gl.getParameter(gl.MAX_TEXTURE_SIZE)
      )
        throw Error("Unsupported panorama");
      wheel.cancel();
      fingers.clear();
      if (texture) gl.deleteTexture(texture);
      yaw = view.heading;
      pitch = view.pitch;
      zoom = 1;
      bearing = (azimuth * Math.PI) / 180;
      texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        image,
      );
      resize.observe(canvas);
      draw();
      canvas.focus();
    },
    clear() {
      wheel.cancel();
      resize.disconnect();
      fingers.clear();
      if (texture) gl.deleteTexture(texture);
      texture = null;
    },
  };
}
