import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const REF_DIR = path.join(ROOT, "docs", "design-reference");
const OUT_CARDS_DIR = path.join(ROOT, "public", "mock", "cards");
const OUT_SHOWS_DIR = path.join(ROOT, "public", "mock", "shows");
const MANIFEST_PATH = path.join(OUT_CARDS_DIR, "manifest.json");

/**
 * Pure photo crop regions (top, left, width, height) inside each reference image.
 * Inset slightly from card borders and stopped strictly above overlapping tag/category pills
 * or poster title overlays so zero badge/text artifacts leak into thumbnails.
 */
const CARD_SPECS = [
  // Latest News (1600x900)
  {
    key: "g20-climate-compact-india-proposal",
    source: "section-latest-news.png",
    crop: { left: 71, top: 275, width: 230, height: 162 },
  },
  {
    key: "indian-startups-ai-funding-surge",
    source: "section-latest-news.png",
    crop: { left: 337, top: 275, width: 233, height: 162 },
  },
  {
    key: "northern-states-flood-rescue-response",
    source: "section-latest-news.png",
    crop: { left: 603, top: 275, width: 232, height: 162 },
  },
  {
    key: "konark-heritage-protection-upgrade",
    source: "section-latest-news.png",
    crop: { left: 868, top: 275, width: 233, height: 162 },
  },
  {
    key: "india-clinch-thrilling-t20-series",
    source: "section-latest-news.png",
    crop: { left: 1134, top: 275, width: 235, height: 162 },
  },

  // PoliticQ (1600x800) - card #0 uses sharper G20 crop above
  {
    key: "youth-push-digital-privacy-bill",
    source: "section-politicq.png",
    crop: { left: 321, top: 264, width: 221, height: 154 },
  },
  {
    key: "india-us-strategic-tech-corridor",
    source: "section-politicq.png",
    crop: { left: 574, top: 264, width: 220, height: 154 },
  },
  {
    key: "five-states-gear-up-assembly-polls",
    source: "section-politicq.png",
    crop: { left: 827, top: 264, width: 222, height: 154 },
  },
  {
    key: "supreme-court-electoral-transparency-notice",
    source: "section-politicq.png",
    crop: { left: 1081, top: 264, width: 222, height: 154 },
  },
  {
    key: "youth-policy-council-urban-mobility",
    source: "section-politicq.png",
    crop: { left: 1337, top: 264, width: 220, height: 154 },
  },

  // Social Circuit / GenZ (1024x512) - card #0 also powers Latest News #6
  {
    key: "genz-campus-sustainability-movement",
    source: "section-genz.png",
    crop: { left: 38, top: 168, width: 145, height: 97 },
  },
  {
    key: "indian-genz-gamers-global-esports-map",
    source: "section-genz.png",
    crop: { left: 204, top: 168, width: 141, height: 97 },
  },
  {
    key: "how-social-algorithms-shape-creator-burnout",
    source: "section-genz.png",
    crop: { left: 367, top: 168, width: 141, height: 97 },
  },
  {
    key: "dumbphones-and-offline-clubs-trend",
    source: "section-genz.png",
    crop: { left: 530, top: 168, width: 141, height: 97 },
  },
  {
    key: "blockcore-to-boho-indian-streetwear-2027",
    source: "section-genz.png",
    crop: { left: 692, top: 168, width: 142, height: 97 },
  },
  {
    key: "beyond-nine-to-five-genz-career-terms",
    source: "section-genz.png",
    crop: { left: 855, top: 168, width: 140, height: 97 },
  },

  // Samaj Central / Samajik Vibe (1024x512)
  {
    key: "genz-pushing-cleaner-greener-cities",
    source: "section-samajik-vibe.png",
    crop: { left: 37, top: 169, width: 146, height: 96 },
  },
  {
    key: "community-libraries-rural-punjab-haryana",
    source: "section-samajik-vibe.png",
    crop: { left: 204, top: 169, width: 140, height: 96 },
  },
  {
    key: "young-changemakers-solving-urban-problems",
    source: "section-samajik-vibe.png",
    crop: { left: 366, top: 169, width: 140, height: 96 },
  },
  {
    key: "mental-health-helplines-regional-languages",
    source: "section-samajik-vibe.png",
    crop: { left: 529, top: 169, width: 142, height: 96 },
  },
  {
    key: "how-genz-revives-indias-living-culture",
    source: "section-samajik-vibe.png",
    crop: { left: 691, top: 169, width: 142, height: 96 },
  },
  {
    key: "small-town-vibes-slow-travel-india",
    source: "section-samajik-vibe.png",
    crop: { left: 854, top: 169, width: 140, height: 96 },
  },

  // Hisaab Kitaab (1024x512)
  {
    key: "index-funds-sip-wave-tier-2-cities",
    source: "section-hisaab-kitaab.png",
    crop: { left: 36, top: 168, width: 147, height: 97 },
  },
  {
    key: "budget-takeaways-young-taxpayers",
    source: "section-hisaab-kitaab.png",
    crop: { left: 204, top: 168, width: 141, height: 97 },
  },
  {
    key: "upi-credit-lines-genz-spending-habits",
    source: "section-hisaab-kitaab.png",
    crop: { left: 365, top: 168, width: 141, height: 97 },
  },
  {
    key: "green-growth-india-sustainable-economy",
    source: "section-hisaab-kitaab.png",
    crop: { left: 527, top: 168, width: 144, height: 97 },
  },
  {
    key: "how-rbi-policy-affects-daily-expenses",
    source: "section-hisaab-kitaab.png",
    crop: { left: 690, top: 168, width: 144, height: 97 },
  },
  {
    key: "new-job-market-skills-that-matter-genz",
    source: "section-hisaab-kitaab.png",
    crop: { left: 853, top: 168, width: 142, height: 97 },
  },

  // Hustle (1024x512)
  {
    key: "genz-founders-building-big-india",
    source: "section-hustle.png",
    crop: { left: 37, top: 168, width: 147, height: 107 },
  },
  {
    key: "from-reels-to-real-business-creator-hustle",
    source: "section-hustle.png",
    crop: { left: 203, top: 168, width: 142, height: 107 },
  },
  {
    key: "solo-founders-micro-saas-india",
    source: "section-hustle.png",
    crop: { left: 366, top: 168, width: 141, height: 107 },
  },
  {
    key: "new-age-hustle-indias-gig-work-boom",
    source: "section-hustle.png",
    crop: { left: 526, top: 168, width: 144, height: 107 },
  },
  {
    key: "high-income-skills-every-genz-should-learn",
    source: "section-hustle.png",
    crop: { left: 691, top: 168, width: 142, height: 107 },
  },
  {
    key: "mohali-chandigarh-tech-corridor-jobs",
    source: "section-hustle.png",
    crop: { left: 852, top: 168, width: 144, height: 107 },
  },
];

/**
 * Show poster illustrations from section-shows.png (1600x900), cropped above the baked white title.
 * Bottom dark scrim mirrors the poster gradient cleanly down to 600x920 (exact 3:4.6 card ratio)
 * so HTML show titles remain crisp, accessible, and bilingual without duplicate baked text.
 */
const SHOW_SPECS = [
  {
    slug: "bro-simple-bol",
    crop: { left: 376, top: 236, width: 204, height: 257 },
    bottomHex: "#200a3c",
  },
  {
    slug: "netaji-just-listen",
    crop: { left: 610, top: 236, width: 200, height: 257 },
    bottomHex: "#32070a",
  },
  {
    slug: "virasat-flashback",
    crop: { left: 839, top: 236, width: 207, height: 257 },
    bottomHex: "#3a2107",
  },
  {
    slug: "aaj-ka-main-character",
    crop: { left: 1074, top: 236, width: 208, height: 257 },
    bottomHex: "#2a0e07",
  },
  {
    slug: "lowkey-awaaz",
    crop: { left: 1312, top: 236, width: 216, height: 257 },
    bottomHex: "#1c0831",
  },
];

async function generateBlurDataURL(buffer) {
  const blurBuf = await sharp(buffer)
    .resize(16, 10, { fit: "fill", kernel: sharp.kernel.lanczos3 })
    .webp({ quality: 45 })
    .toBuffer();
  return `data:image/webp;base64,${blurBuf.toString("base64")}`;
}

async function processCard(spec) {
  const srcPath = path.join(REF_DIR, spec.source);
  const extracted = await sharp(srcPath).extract(spec.crop).toBuffer();

  // Upscale 2x from native crop with Lanczos3 + mild sharpen before fitting exact card targets
  const upscaled = await sharp(extracted)
    .resize(spec.crop.width * 2, spec.crop.height * 2, { kernel: sharp.kernel.lanczos3 })
    .sharpen({ sigma: 0.75, m1: 0.8, m2: 1.4 })
    .toBuffer();

  const cardBase = path.join(OUT_CARDS_DIR, `${spec.key}-card`);
  const thumbBase = path.join(OUT_CARDS_DIR, `${spec.key}-thumb`);

  const cardPipeline = sharp(upscaled).resize(800, 500, {
    fit: "cover",
    position: "attention",
    kernel: sharp.kernel.lanczos3,
  });
  await Promise.all([
    cardPipeline.clone().webp({ quality: 86 }).toFile(`${cardBase}.webp`),
    cardPipeline.clone().avif({ quality: 68 }).toFile(`${cardBase}.avif`),
  ]);

  const thumbPipeline = sharp(upscaled).resize(400, 250, {
    fit: "cover",
    position: "attention",
    kernel: sharp.kernel.lanczos3,
  });
  await Promise.all([
    thumbPipeline.clone().webp({ quality: 82 }).toFile(`${thumbBase}.webp`),
    thumbPipeline.clone().avif({ quality: 64 }).toFile(`${thumbBase}.avif`),
  ]);

  const blurDataURL = await generateBlurDataURL(upscaled);
  return {
    key: spec.key,
    cardSrc: `/mock/cards/${spec.key}-card.webp`,
    thumbSrc: `/mock/cards/${spec.key}-thumb.webp`,
    blurDataURL,
  };
}

function buildBottomFadeSvg(width, height, bottomHex) {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
      `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="56%" stop-color="${bottomHex}" stop-opacity="0"/>` +
      `<stop offset="78%" stop-color="${bottomHex}" stop-opacity="0.92"/>` +
      `<stop offset="100%" stop-color="${bottomHex}" stop-opacity="1"/>` +
      `</linearGradient></defs>` +
      `<rect width="${width}" height="${height}" fill="url(#g)"/></svg>`
  );
}

async function processShow(spec) {
  const srcPath = path.join(REF_DIR, "section-shows.png");
  const extracted = await sharp(srcPath).extract(spec.crop).toBuffer();

  // Artwork occupies top ~76% (600x705), bottom smoothly blends into matching dark poster base
  const artWidth = 600;
  const artHeight = Math.round((spec.crop.height / spec.crop.width) * artWidth);
  const posterWidth = 600;
  const posterHeight = 920;

  const upscaledArt = await sharp(extracted)
    .resize(artWidth, artHeight, { kernel: sharp.kernel.lanczos3 })
    .sharpen({ sigma: 0.75, m1: 0.8, m2: 1.4 })
    .toBuffer();

  const composed = await sharp({
    create: {
      width: posterWidth,
      height: posterHeight,
      channels: 3,
      background: spec.bottomHex,
    },
  })
    .composite([
      { input: upscaledArt, top: 0, left: 0 },
      { input: buildBottomFadeSvg(posterWidth, posterHeight, spec.bottomHex), top: 0, left: 0 },
    ])
    .png()
    .toBuffer();

  const outBase = path.join(OUT_SHOWS_DIR, `${spec.slug}-poster`);
  await Promise.all([
    sharp(composed).webp({ quality: 88 }).toFile(`${outBase}.webp`),
    sharp(composed).avif({ quality: 70 }).toFile(`${outBase}.avif`),
  ]);

  const blurBuf = await sharp(composed)
    .resize(12, 18, { fit: "fill", kernel: sharp.kernel.lanczos3 })
    .webp({ quality: 45 })
    .toBuffer();

  return {
    slug: spec.slug,
    coverImage: `/mock/shows/${spec.slug}-poster.webp`,
    blurDataURL: `data:image/webp;base64,${blurBuf.toString("base64")}`,
  };
}

async function main() {
  fs.mkdirSync(OUT_CARDS_DIR, { recursive: true });
  fs.mkdirSync(OUT_SHOWS_DIR, { recursive: true });

  const cardResults = {};
  for (const spec of CARD_SPECS) {
    cardResults[spec.key] = await processCard(spec);
  }

  const showResults = {};
  for (const spec of SHOW_SPECS) {
    showResults[spec.slug] = await processShow(spec);
  }

  fs.writeFileSync(
    MANIFEST_PATH,
    `${JSON.stringify({ cards: cardResults, shows: showResults }, null, 2)}\n`
  );

  console.log(
    `Extracted ${Object.keys(cardResults).length} card assets to public/mock/cards/ and ${Object.keys(showResults).length} show posters to public/mock/shows/.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
