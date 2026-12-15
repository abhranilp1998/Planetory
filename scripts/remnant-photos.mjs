// Use the original credited public composites without crops or new colors.
import { createRequire } from "node:module";
import { resolve } from "node:path";
const source = resolve(process.argv[2]);
const sharp = createRequire(source + "/package.json")("sharp");
for (const [name, id] of [
  ["tycho", "tycho"],
  ["sn", "sn-1987a"],
  ["crab", "crab-nebula"],
  ["casa24", "cassiopeia-a"],
]) {
  for (const [suffix, width, quality] of [
    ["", 3200, 93],
    ["-thumb", 312, 86],
  ]) {
    const image = sharp(resolve(source, name + ".jpg"), { failOn: "warning" });
    await image
      .resize({ width, withoutEnlargement: true })
      .webp({ quality })
      .toFile("dist/assets/deep-sky/" + id + suffix + ".webp");
  }
}
