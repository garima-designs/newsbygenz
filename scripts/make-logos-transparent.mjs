import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const BRAND_DIR = path.resolve(process.cwd(), "public/brand");
const ORIGINALS_DIR = path.join(BRAND_DIR, "originals");

const TARGET_FILES = [
  "logo-horizontal.png",
  "logo-primary.png",
  "mark-khabar.png",
  "mark-mic.png",
  "wordmark-genz.png",
];

function isNearWhite(r, g, b) {
  const min = Math.min(r, g, b);
  const max = Math.max(r, g, b);
  return min >= 230 && max - min <= 25;
}

function isBlueWordmark(r, g, b) {
  return b >= 95 && b - r >= 15 && b - g >= 10;
}

function isPureBlackText(r, g, b) {
  return r <= 75 && g <= 75 && b <= 75 && Math.max(r, g, b) - Math.min(r, g, b) <= 20;
}

function clampByte(value) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

async function processLogo(filename) {
  const workingPath = path.join(BRAND_DIR, filename);
  const originalPath = path.join(ORIGINALS_DIR, filename);

  try {
    await fs.access(originalPath);
  } catch {
    await fs.copyFile(workingPath, originalPath);
  }

  const { data, info } = await sharp(originalPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height, channels } = info;
  const totalPixels = width * height;
  const bgMask = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;

  const trySeed = (x, y) => {
    const idx = y * width + x;
    if (bgMask[idx] === 1) return;
    const off = idx * channels;
    if (isNearWhite(data[off], data[off + 1], data[off + 2])) {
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

  // Detect enclosed near-white letter counters (e.g. inside 'e' in GenZ and 'B' in By)
  // by only clearing small interior components surrounded strictly by blue wordmark or black 'By' text.
  const visitedInterior = new Uint8Array(totalPixels);
  const compQueue = new Int32Array(totalPixels);

  for (let i = 0; i < totalPixels; i++) {
    if (bgMask[i] === 1 || visitedInterior[i] === 1) continue;
    const off0 = i * channels;
    if (!isNearWhite(data[off0], data[off0 + 1], data[off0 + 2])) continue;

    let cHead = 0;
    let cTail = 0;
    let onlyBlueOrBlack = true;
    visitedInterior[i] = 1;
    compQueue[cTail++] = i;

    while (cHead < cTail) {
      const curr = compQueue[cHead++];
      const x = curr % width;
      const y = (curr - x) / width;

      const neighbors = [
        x > 0 ? curr - 1 : -1,
        x < width - 1 ? curr + 1 : -1,
        y > 0 ? curr - width : -1,
        y < height - 1 ? curr + width : -1,
      ];

      for (const nIdx of neighbors) {
        if (nIdx < 0) continue;
        if (bgMask[nIdx] === 1) continue;
        const nOff = nIdx * channels;
        const nr = data[nOff];
        const ng = data[nOff + 1];
        const nb = data[nOff + 2];

        if (isNearWhite(nr, ng, nb)) {
          if (visitedInterior[nIdx] === 0) {
            visitedInterior[nIdx] = 1;
            compQueue[cTail++] = nIdx;
          }
        } else if (
          !isBlueWordmark(nr, ng, nb) &&
          !isPureBlackText(nr, ng, nb) &&
          !(y > height * 0.52 && nb >= nr - 8)
        ) {
          onlyBlueOrBlack = false;
        }
      }
    }

    if (onlyBlueOrBlack && cTail < 6000) {
      for (let k = 0; k < cTail; k++) {
        bgMask[compQueue[k]] = 1;
      }
    }
  }

  const out = Buffer.from(data);

  for (let i = 0; i < totalPixels; i++) {
    if (bgMask[i] === 1) {
      out[i * channels + 3] = 0;
    }
  }

  // Edge feathering + white-halo decontamination for immediate boundary pixels (including colored anti-aliasing)
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      if (bgMask[idx] === 1) continue;

      const touchesBg =
        bgMask[idx - 1] === 1 ||
        bgMask[idx + 1] === 1 ||
        bgMask[idx - width] === 1 ||
        bgMask[idx + width] === 1;

      if (!touchesBg) continue;

      const off = idx * channels;
      const r = data[off];
      const g = data[off + 1];
      const b = data[off + 2];
      const min = Math.min(r, g, b);
      const max = Math.max(r, g, b);
      const chroma = max - min;

      // Neutral anti-aliased fringe (around dark "By", mic handle, etc.)
      if (min >= 145 && chroma <= 40) {
        const lum = (r + g + b) / 3;
        const opacity = Math.max(0.08, Math.min(1, (255 - lum) / 110));
        out[off] = clampByte((r - 255 * (1 - opacity)) / opacity);
        out[off + 1] = clampByte((g - 255 * (1 - opacity)) / opacity);
        out[off + 2] = clampByte((b - 255 * (1 - opacity)) / opacity);
        out[off + 3] = clampByte(255 * opacity);
      } else if (min >= 115 && max >= 195) {
        // Colored anti-aliased edge blended with white (e.g. blue GenZ / red banner exterior edge)
        const opacity = Math.max(0.15, Math.min(1, (255 - min) / 140));
        out[off] = clampByte((r - 255 * (1 - opacity)) / opacity);
        out[off + 1] = clampByte((g - 255 * (1 - opacity)) / opacity);
        out[off + 2] = clampByte((b - 255 * (1 - opacity)) / opacity);
        out[off + 3] = clampByte(255 * opacity);
      }
    }
  }

  await sharp(out, { raw: { width, height, channels } })
    .png({ compressionLevel: 9 })
    .toFile(workingPath);

  let clearedCount = 0;
  for (let i = 0; i < totalPixels; i++) {
    if (bgMask[i] === 1) clearedCount++;
  }

  return {
    filename,
    width,
    height,
    transparentRatio: Number((clearedCount / totalPixels).toFixed(3)),
  };
}

async function main() {
  await fs.mkdir(ORIGINALS_DIR, { recursive: true });
  const results = [];
  for (const file of TARGET_FILES) {
    results.push(await processLogo(file));
  }
  console.log("Processed brand logos:", results);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
