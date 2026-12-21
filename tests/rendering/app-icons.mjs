// Compile the existing vector mark for Android launchers. Run only when
// updating the artwork. The published site serves the PNGs directly.
import { readFile, writeFile } from "node:fs/promises";
import { launch } from "./browsers.mjs";

const assets = new URL("../../dist/assets/", import.meta.url);
const svg = await readFile(new URL("mark.svg", assets), "utf8");
const browser = await launch("chrome");
try {
  const page = await browser.newPage();
  for (const [label, size, scale] of [["192", 192, 0.93], ["512", 512, 0.93], ["maskable", 512, 0.76]]) {
    // Keep the entire orbit within the mask's central 80% diameter.
    const png = await page.evaluate(async ({ svg, size, scale }) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const context = canvas.getContext("2d");
      context.fillStyle = "#070a0e";
      context.fillRect(0, 0, size, size);
      const image = new Image();
      image.src = "data:image/svg+xml," + encodeURIComponent(svg);
      await image.decode();
      const width = size * scale;
      const offset = (size - width) / 2;
      context.drawImage(image, offset, offset, width, width);
      return canvas.toDataURL("image/png").split(",")[1];
    }, { svg, size, scale });
    await writeFile(new URL("atlas-" + label + ".png", assets), Buffer.from(png, "base64"));
  }
} finally {
  await browser.close();
}
