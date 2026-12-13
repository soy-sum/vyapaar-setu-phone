// Makes the raster icons from app/icon.svg: favicon.ico (16/32/48), apple-icon.png (180) and
// public/brand/icon-512.png. Run after changing the mark: `node scripts/brand-icons.mjs`.
import sharp from "sharp";
import { readFileSync, writeFileSync } from "node:fs";

const svg = readFileSync("app/icon.svg");
const png = (size) => sharp(svg, { density: 144 }).resize(size, size).png().toBuffer();

writeFileSync("app/apple-icon.png", await png(180));
writeFileSync("public/brand/icon-512.png", await png(512));

// An .ico that holds PNG images (supported by every current browser).
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map(png));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((size, i) => {
  const at = 6 + 16 * i;
  header.writeUInt8(size, at);
  header.writeUInt8(size, at + 1);
  header.writeUInt16LE(1, at + 4);
  header.writeUInt16LE(32, at + 6);
  header.writeUInt32LE(images[i].length, at + 8);
  header.writeUInt32LE(offset, at + 12);
  offset += images[i].length;
});
writeFileSync("app/favicon.ico", Buffer.concat([header, ...images]));
console.log("icons written");
