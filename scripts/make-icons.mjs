import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

const outDir = path.join(process.cwd(), "public", "icons");
fs.mkdirSync(outDir, { recursive: true });

const svg = (size) => `
<svg width="${size}" height="${size}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
  <rect width="100" height="100" rx="18" fill="#0f5132"/>
  <text x="50" y="68" font-family="Noto Sans Tamil, Latha, sans-serif" font-size="58" font-weight="700" fill="#ffffff" text-anchor="middle">ந</text>
</svg>`;

async function run() {
  for (const size of [192, 512]) {
    await sharp(Buffer.from(svg(size))).resize(size, size).png().toFile(path.join(outDir, `icon-${size}.png`));
  }
  await sharp(Buffer.from(svg(180))).resize(180, 180).png().toFile(path.join(process.cwd(), "public", "apple-touch-icon.png"));
  console.log("Icons written to public/icons and public/apple-touch-icon.png");
}
run();
