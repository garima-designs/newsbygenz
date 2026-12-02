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

function isDarkNavyPixel(r, g, b) {
  const max = Math.max(r, g, b);
  return max <= 135 && b >= r + 10 && b >= g + 4 && r <= 72;
}

function isCardBorderLine(r, g, b) {
  return b >= 60 && b <= 155 && r <= 90 && g <= 120 && b >= r + 14;
}

function isWarmYellowPixel(r, g, b) {
  return r >= 165 && g >= 110 && r - b >= 75;
}

function isRedAccentPixel(r, g, b) {
  return r >= 115 && r - b >= 40 && r - g >= 30;
}

function floodFillRemove(data, width, height, channels, shouldRemovePixel) {
  const totalPixels = width * height;
  const bgMask = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;

  const trySeed = (x, y) => {
    const idx = y * width + x;
    if (bgMask[idx] === 1) return;
    const off = idx * channels;
    if (shouldRemovePixel(data[off], data[off + 1], data[off + 2], x, y)) {
      bgMask[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x++) {
    trySeed(x, 0);
    trySeed(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    trySeed(0, y);
    trySeed(width - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;

    if (x > 0) trySeed(x - 1, y);
    if (x < width - 1) trySeed(x + 1, y);
    if (y > 0) trySeed(x, y - 1);
    if (y < height - 1) trySeed(x, y + 1);
  }

  for (let i = 0; i < totalPixels; i++) {
    if (bgMask[i] === 1) {
      data[i * channels + 3] = 0;
    }
  }

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      if (bgMask[idx] === 1) continue;

      let bgNeighbors = 0;
      if (bgMask[idx - 1] === 1) bgNeighbors++;
      if (bgMask[idx + 1] === 1) bgNeighbors++;
      if (bgMask[idx - width] === 1) bgNeighbors++;
      if (bgMask[idx + width] === 1) bgNeighbors++;

      if (bgNeighbors > 0) {
        const off = idx * channels;
        const max = Math.max(data[off], data[off + 1], data[off + 2]);
        if (max < 170) {
          const factor = bgNeighbors >= 3 ? 0.35 : bgNeighbors === 2 ? 0.65 : 0.85;
          data[off + 3] = Math.round(data[off + 3] * factor);
        }
      }
    }
  }
}

function clearEnclosedNavyPockets(data, width, height, channels, maxYRatio = 0.6) {
  const maxY = Math.floor(height * maxYRatio);
  for (let y = 0; y < maxY; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const off = idx * channels;
      const r = data[off];
      const g = data[off + 1];
      const b = data[off + 2];
      if (data[off + 3] > 0 && b >= 45 && b <= 125 && r <= 42 && g <= 65 && b - r >= 18) {
        data[off + 3] = 0;
      }
    }
  }
}

async function extractSticker({
  sourcePath,
  crop,
  outName,
  wipeRects = [],
  redOnlyRects = [],
  clearPockets = false,
}) {
  const { data, info } = await sharp(sourcePath)
    .extract(crop)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height, channels } = info;

  for (const [mx, my, mw, mh] of wipeRects) {
    for (let y = my; y < Math.min(height, my + mh); y++) {
      for (let x = mx; x < Math.min(width, mx + mw); x++) {
        data[(y * width + x) * channels + 3] = 0;
      }
    }
  }

  for (const [mx, my, mw, mh] of redOnlyRects) {
    for (let y = my; y < Math.min(height, my + mh); y++) {
      for (let x = mx; x < Math.min(width, mx + mw); x++) {
        const off = (y * width + x) * channels;
        if (isRedAccentPixel(data[off], data[off + 1], data[off + 2])) {
          data[off + 3] = 0;
        }
      }
    }
  }

  floodFillRemove(data, width, height, channels, (r, g, b, x, y) => {
    if (data[(y * width + x) * channels + 3] === 0) return true;
    return isDarkNavyPixel(r, g, b) || isCardBorderLine(r, g, b);
  });

  if (clearPockets) {
    clearEnclosedNavyPockets(data, width, height, channels, 0.55);
  }

  const outPath = path.join(OUTPUT_DIR, outName);
  const meta = await sharp(data, { raw: { width, height, channels } })
    .trim({ threshold: 4 })
    .webp({ quality: 92, alphaQuality: 100 })
    .toFile(outPath);

  console.log(`Saved ${outName}: ${meta.width}x${meta.height} (${meta.size} bytes)`);
}

async function extractBannerProp({
  sourcePath,
  crop,
  outName,
  stripYellow = false,
  maskRects = [],
}) {
  const { data, info } = await sharp(sourcePath)
    .extract(crop)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height, channels } = info;

  for (const [mx, my, mw, mh] of maskRects) {
    for (let y = my; y < Math.min(height, my + mh); y++) {
      for (let x = mx; x < Math.min(width, mx + mw); x++) {
        data[(y * width + x) * channels + 3] = 0;
      }
    }
  }

  floodFillRemove(data, width, height, channels, (r, g, b, x, y) => {
    if (data[(y * width + x) * channels + 3] === 0) return true;
    if (isDarkNavyPixel(r, g, b)) return true;
    if (stripYellow && isWarmYellowPixel(r, g, b)) return true;
    return false;
  });

  if (stripYellow) {
    for (let y = 0; y < Math.floor(height * 0.55); y++) {
      for (let x = 0; x < width; x++) {
        const off = (y * width + x) * channels;
        if (data[off + 3] > 0 && isWarmYellowPixel(data[off], data[off + 1], data[off + 2])) {
          data[off + 3] = 0;
        }
      }
    }
  }

  const outPath = path.join(OUTPUT_DIR, outName);
  const meta = await sharp(data, { raw: { width, height, channels } })
    .trim({ threshold: 4 })
    .webp({ quality: 92, alphaQuality: 100 })
    .toFile(outPath);

  console.log(`Saved ${outName}: ${meta.width}x${meta.height} (${meta.size} bytes)`);
}

async function main() {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });

  const bannerPath = await resolveFirstExisting(SOURCE_CANDIDATES.banner);
  const infographicPath = await resolveFirstExisting(SOURCE_CANDIDATES.infographic);

  // 1. Infographic white-outline people stickers (crop tightly, flash lines rendered via vector tokens)
  await extractSticker({
    sourcePath: infographicPath,
    crop: { left: 292, top: 88, width: 376, height: 240 },
    outName: "group-four.webp",
    wipeRects: [[280, 0, 96, 70]],
    clearPockets: true,
  });

  await extractSticker({
    sourcePath: infographicPath,
    crop: { left: 16, top: 376, width: 135, height: 175 },
    outName: "person-mic.webp",
    wipeRects: [[98, 0, 37, 26]],
  });

  await extractSticker({
    sourcePath: infographicPath,
    crop: { left: 353, top: 376, width: 143, height: 175 },
    outName: "person-notebook.webp",
    wipeRects: [[104, 0, 39, 28]],
  });

  await extractSticker({
    sourcePath: infographicPath,
    crop: { left: 18, top: 583, width: 182, height: 152 },
    outName: "person-camera.webp",
    wipeRects: [[118, 0, 64, 34]],
  });

  // 2. Banner editorial props
  await extractBannerProp({
    sourcePath: bannerPath,
    crop: { left: 24, top: 152, width: 172, height: 148 },
    outName: "megaphone.webp",
    stripYellow: true,
    maskRects: [[140, 0, 32, 92]],
  });

  await extractBannerProp({
    sourcePath: bannerPath,
    crop: { left: 326, top: 196, width: 256, height: 110 },
    outName: "newspaper-stack.webp",
  });

  await extractBannerProp({
    sourcePath: bannerPath,
    crop: { left: 614, top: 202, width: 192, height: 100 },
    outName: "camera.webp",
  });

  await extractBannerProp({
    sourcePath: bannerPath,
    crop: { left: 820, top: 174, width: 188, height: 122 },
    outName: "laptop.webp",
    stripYellow: true,
    maskRects: [[0, 0, 55, 70]],
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
