import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { zipSync, unzipSync } from "fflate";
import assert from "node:assert/strict";
import sharp from "sharp";

const manifest = JSON.parse(readFileSync("manifest.json", "utf8"));
const paths = new Set([
  "manifest.json", manifest.background.service_worker, manifest.action.default_popup,
  "src/popup.js", ...Object.values(manifest.icons), ...Object.values(manifest.action.default_icon),
  ...manifest.content_scripts.flatMap(script => [...script.js, ...script.css]),
]);
assert.ok(manifest.description.length <= 132);
for (const [size, path] of Object.entries(manifest.icons)) {
  const { width, height, format, hasAlpha } = await sharp(path).metadata();
  assert.deepEqual([width, height, format, hasAlpha], [+size, +size, "png", true]);
}
const files = Object.fromEntries([...paths].sort().map(path => [path, readFileSync(path)]));
const zip = zipSync(files, { level: 9, mtime: new Date(2000, 0, 1) });
const unpacked = unzipSync(zip);
for (const [path, bytes] of Object.entries(files)) {
  assert.deepEqual(Buffer.from(unpacked[path]), bytes);
}
mkdirSync("dist", {recursive:true});
const target = "dist/reddit-profile-unhider-" + manifest.version + ".zip";
writeFileSync(target, zip);
console.log(target, paths.size, "files,", zip.length, "bytes");
