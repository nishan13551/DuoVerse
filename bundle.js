import { buildSync } from "esbuild";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
export function assets() {
  const files = new Map();
  for (const file of [
    "index.html",
    "style.css",
    "hero.png",
    "font.ttf",
    "beach.png",
    "tropic.png",
  ])
    files.set("/" + file, readFileSync("public/" + file));
  const licenses = [
    "public/OFL.txt",
    "node_modules/three/LICENSE",
    "node_modules/phaser/LICENSE.md",
    "node_modules/matter-js/LICENSE",
    "node_modules/@colyseus/schema/LICENSE",
  ];
  files.set(
    "/licenses.txt",
    licenses
      .map((path) => path + "\n" + readFileSync(path, "utf8"))
      .join("\n\n"),
  );
  const result = buildSync({
    entryPoints: ["public/client.js"],
    inject: ["android/compat.js"],
    bundle: true,
    write: false,
    minify: true,
    format: "esm",
    target: "es2020",
    legalComments: "inline",
  });
  files.set("/client.js", result.outputFiles[0].contents);
  return files;
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const out = process.argv[2] || "dist";
  mkdirSync(out, { recursive: true });
  for (let [name, data] of assets()) writeFileSync(out + name, data);
}
