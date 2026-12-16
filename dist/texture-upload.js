// WebGL 1 reports oversize and out-of-memory uploads through getError,
// without throwing. Only call on a new image, never on the hot draw path.
export function uploadTexture(gl, image, mipmaps = false) {
  const limit = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const w = image.naturalWidth || image.width;
  const h = image.naturalHeight || image.height;
  if (!(w && h && limit)) return false;
  const scale = Math.min(1, limit / Math.max(w, h));
  let source = image;
  try {
    if (scale < 1) {
      source = document.createElement("canvas");
      source.width = Math.max(1, Math.round(w * scale));
      source.height = Math.max(1, Math.round(h * scale));
      const ctx = source.getContext("2d");
      if (!ctx) return false;
      ctx.drawImage(image, 0, 0, source.width, source.height);
    }
    const target = gl.TEXTURE_2D;
    gl.texImage2D(target, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    if (mipmaps) {
      const powerOfTwo = (n) => (n & (n - 1)) === 0;
      const pot =
        powerOfTwo(source.naturalWidth || source.width) &&
        powerOfTwo(source.naturalHeight || source.height);
      gl.texParameteri(target, gl.TEXTURE_WRAP_S, pot ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, pot ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      if (pot) gl.generateMipmap(target);
    }
    return gl.getError() === gl.NO_ERROR;
  } catch {
    return false;
  } finally {
    if (source !== image) source.width = 0;
  }
}
