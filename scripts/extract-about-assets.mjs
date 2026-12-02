import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const OUTPUT_DIR = path.resolve(process.cwd(), "public/about");

const SOURCE_CANDIDATES = {
  banner: [
    path.resolve(process.cwd(), "docs/design-reference/about-banner.png"),
    "C:/Users/amand/.gemini/antigravity/brain/7ee3275c-5be2-4517-8ee3-58c012d4a67d/.user_uploaded/media_1796200978289_9c55ef63.jpg",
  ],
  infographic: [
    path.resolve(process.cwd(), "docs/design-reference/about-infographic.png"),
    "C:/Users/amand/.gemini/antigravity/brain/7ee3275c-5be2-4517-8ee3-58c012d4a67d/.user_uploaded/media_1796200971740_ba486d4a.jpg",
  ],
};

async function resolveFirstExisting(paths) {
  for (const candidate of paths) {
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      // Try next candidate
    }
  }
  throw new Error(`No reference image found in candidates: ${paths.join(", ")}`);
}

/**
 * Crops the full-width bottom illustration strip from the banner reference
 * (megaphone, yellow circles, red squiggles, NEWS pile, camera, laptop, navy wave)
 * while clearing the centered HTML title/underline/tagline region cleanly into ambient navy.
 */
async function extractBannerStrip(bannerPath) {
  const { width: srcW = 1024, height: srcH = 343 } = await sharp(bannerPath).metadata();
  const stripTop = Math.round(srcH * 0.326); // ~112 on 1024x343
  const stripHeight = srcH - stripTop; // ~231

  const { data, info } = await sharp(bannerPath)
    .extract({ left: 0, top: stripTop, width: srcW, height: stripHeight })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height, channels } = info;

  // Clear center title bottom / red underline / tagline area (x=24%..76%, y=0..71 in strip)
  const xMin = Math.round(width * 0.24);
  const xMax = Math.round(width * 0.76);
  const yClearEnd = Math.round(height * 0.31); // ~y=71 in 231px strip (~y=183 in original)

  for (let y = 0; y <= yClearEnd; y++) {
    for (let x = xMin; x <= xMax; x++) {
      // Sample ambient navy just left/right & below the center title/tagline band
      const leftOff = (y * width + Math.max(0, xMin - 4)) * channels;
      const rightOff = (y * width + Math.min(width - 1, xMax + 4)) * channels;
      const belowOff = (Math.min(height - 1, yClearEnd + 4) * width + x) * channels;
      const tx = (x - xMin) / Math.max(1, xMax - xMin);
      const ty = y / Math.max(1, yClearEnd);

      const hR = data[leftOff] * (1 - tx) + data[rightOff] * tx;
      const hG = data[leftOff + 1] * (1 - tx) + data[rightOff + 1] * tx;
      const hB = data[leftOff + 2] * (1 - tx) + data[rightOff + 2] * tx;

      const dstOff = (y * width + x) * channels;
      data[dstOff] = Math.round(hR * (1 - ty * 0.6) + data[belowOff] * (ty * 0.6));
      data[dstOff + 1] = Math.round(hG * (1 - ty * 0.6) + data[belowOff + 1] * (ty * 0.6));
      data[dstOff + 2] = Math.round(hB * (1 - ty * 0.6) + data[belowOff + 2] * (ty * 0.6));
      data[dstOff + 3] = 255;
    }
  }

  const outPath = path.join(OUTPUT_DIR, "banner-strip.webp");
  const meta = await sharp(data, { raw: { width, height, channels } })
    .webp({ quality: 92 })
    .toFile(outPath);
  console.log(`Saved banner-strip.webp: ${meta.width}x${meta.height} (${meta.size} bytes)`);
}

/**
 * Crops clean rectangular portrait assets intended for shaped circular/blob clipping.
 * Replaces top-right stray flash rays cleanly using pure navy sampled from (2, 2).
 */
async function extractPortrait({ sourcePath, crop, outName, coverCornerRects = [] }) {
  const { data, info } = await sharp(sourcePath)
    .extract(crop)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height, channels } = info;
  const sampleOff = (2 * width + 2) * channels;
  const bgR = data[sampleOff];
  const bgG = data[sampleOff + 1];
  const bgB = data[sampleOff + 2];

  for (const [rx, ry, rw, rh] of coverCornerRects) {
    for (let y = ry; y < Math.min(height, ry + rh); y++) {
      const rowOff = (y * width + Math.max(0, rx - 4)) * channels;
      const rowR = data[rowOff] < 65 ? data[rowOff] : bgR;
      const rowG = data[rowOff] < 65 ? data[rowOff + 1] : bgG;
      const rowB = data[rowOff] < 65 ? data[rowOff + 2] : bgB;

      for (let x = rx; x < Math.min(width, rx + rw); x++) {
        const off = (y * width + x) * channels;
        data[off] = rowR;
        data[off + 1] = rowG;
        data[off + 2] = rowB;
      }
    }
  }

  const outPath = path.join(OUTPUT_DIR, outName);
  const meta = await sharp(data, { raw: { width, height, channels } })
    .webp({ quality: 92 })
    .toFile(outPath);
  console.log(`Saved ${outName}: ${meta.width}x${meta.height} (${meta.size} bytes)`);
}

async function main() {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });

  const bannerPath = await resolveFirstExisting(SOURCE_CANDIDATES.banner);
  const infographicPath = await resolveFirstExisting(SOURCE_CANDIDATES.infographic);

  await extractBannerStrip(bannerPath);

  await extractPortrait({
    sourcePath: infographicPath,
    crop: { left: 294, top: 92, width: 372, height: 232 },
    outName: "group-four.webp",
    coverCornerRects: [[286, 0, 86, 62]],
  });

  await extractPortrait({
    sourcePath: infographicPath,
    crop: { left: 26, top: 374, width: 124, height: 172 },
    outName: "person-mic.webp",
    coverCornerRects: [[94, 0, 30, 30]],
  });

  await extractPortrait({
    sourcePath: infographicPath,
    crop: { left: 360, top: 374, width: 132, height: 172 },
    outName: "person-notebook.webp",
    coverCornerRects: [[94, 0, 38, 30]],
  });

  await extractPortrait({
    sourcePath: infographicPath,
    crop: { left: 26, top: 590, width: 170, height: 138 },
    outName: "person-camera.webp",
    coverCornerRects: [[124, 0, 46, 44]],
  });

  for (const stale of ["megaphone.webp", "newspaper-stack.webp", "camera.webp", "laptop.webp"]) {
    await fs.rm(path.join(OUTPUT_DIR, stale), { force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
