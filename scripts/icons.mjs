import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

for (const size of [16, 32, 48, 128]) {
  const padding = size === 128 ? 16 : 0;
  const icon = sharp("icons/icon.svg", { density: 576 }).resize(size - 2 * padding);
  if (padding) icon.extend({ top: padding, bottom: padding, left: padding, right: padding,
    background: "#00000000" });
  await icon.png().toFile("icons/icon" + size + ".png");
}

// Inline the same mark in the panel without exposing extension files to sites.
const svg = readFileSync("icons/icon.svg", "utf8").trim().replace(/>\s+</g, "><");
const css = readFileSync("src/styles.css", "utf8");
writeFileSync("src/styles.css", css.replace(/data:image\/svg\+xml,[^"]+/, "data:image/svg+xml," + encodeURIComponent(svg)));
