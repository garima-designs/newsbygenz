import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const RAW_DIR = path.join(ROOT, "assets-raw");
const MOCK_PUBLIC_DIR = path.join(ROOT, "public", "mock");
const ARTICLES_JSON = path.join(ROOT, "src", "data", "mock", "articles.json");
const SHOWS_JSON = path.join(ROOT, "src", "data", "mock", "shows.json");
const VIDEOS_JSON = path.join(ROOT, "src", "data", "mock", "videos.json");
const CREDITS_MD = path.join(MOCK_PUBLIC_DIR, "CREDITS.md");

const USER_AGENT = "KhabarByGenZ/1.0 (https://khabarbygenz.in; contact@khabarbygenz.in)";

const ALLOWED_LICENSES = [
  "cc0",
  "public domain",
  "cc by",
  "cc-by",
  "godl-india",
  "fal",
  "attribution",
];

const BLOCKED_TITLE_TERMS = [
  "logo",
  "emblem",
  "coat of arms",
  "seal",
  "signature",
  "diagram",
  "map",
  "chart",
  "graph",
  "flag_of",
  "flag of",
  "icon",
  "screenshot",
  "locator",
  "stamp",
  "coin",
  "painting",
  "engraving",
  "etching",
  "manuscript",
  "diary",
  "plaque",
  "page",
  "scan",
  "van dyck",
  "statelibqld",
  "harris & ewing",
  "ad in seattle",
];

const ARTICLE_QUERY_MAP = {
  "youth-push-digital-privacy-bill": ["Parliament house New Delhi", "Sansad Bhavan New Delhi"],
  "indian-startups-ai-funding-surge": [
    "Bengaluru IT park building glass",
    "coworking space laptops",
  ],
  "india-clinch-thrilling-t20-series": ["cricket stadium floodlights", "cricket match stadium"],
  "konark-heritage-protection-upgrade": ["Konark Sun Temple Odisha", "Konark stone carving"],
  "g20-climate-compact-india-proposal": [
    "G20 summit New Delhi Bharat Mandapam",
    "international conference podium",
  ],
  "india-us-strategic-tech-corridor": ["India Gate New Delhi evening", "diplomatic summit hall"],
  "five-states-gear-up-assembly-polls": [
    "Indian election voting finger ink",
    "polling station India",
  ],
  "supreme-court-electoral-transparency-notice": [
    "Supreme Court of India New Delhi",
    "Supreme Court building India",
  ],
  "youth-policy-council-urban-mobility": [
    "Delhi Metro train station",
    "urban public transit train",
  ],
  "genz-campus-sustainability-movement": [
    "university campus students trees",
    "college campus green courtyard",
  ],
  "how-social-algorithms-shape-creator-burnout": [
    "video editing studio monitor",
    "content creator microphone desk",
  ],
  "dumbphones-and-offline-clubs-trend": [
    "students reading park sunlight",
    "people reading outdoors bench",
  ],
  "northern-states-flood-rescue-response": [
    "Chennai floods rain street India",
    "Kerala monsoon floods India",
  ],
  "community-libraries-rural-punjab-haryana": [
    "library bookshelf students reading",
    "public library study room",
  ],
  "mental-health-helplines-regional-languages": [
    "coffee cup notebook laptop",
    "quiet cafe study desk",
  ],
  "budget-takeaways-young-taxpayers": ["Indian rupee currency notes", "financial newspaper desk"],
  "upi-credit-lines-genz-spending-habits": [
    "smartphone cafe coffee payment",
    "mobile phone cafe table",
  ],
  "index-funds-sip-wave-tier-2-cities": [
    "Bombay Stock Exchange Mumbai",
    "modern financial district Mumbai",
  ],
  "mohali-chandigarh-tech-corridor-jobs": [
    "Chandigarh architecture IT park",
    "modern glass office building India",
  ],
  "solo-founders-micro-saas-india": ["laptop code screen coffee desk", "programmer coding laptop"],
  "jaipur-stepwells-night-cultural-walks": [
    "Chand Baori stepwell Rajasthan",
    "Panna Meena ka Kund Jaipur",
  ],
  "indie-classical-fusion-vinyl-revival": [
    "vinyl record turntable player",
    "sitar classical music concert",
  ],
  "ipl-mega-auction-young-uncapped-stars": [
    "Wankhede Stadium Mumbai cricket",
    "cricket stadium pitch match",
  ],
  "indian-womens-athletics-track-breakthrough": [
    "running track stadium lanes sunset",
    "athletes track sprinting race",
  ],
  "blockcore-to-boho-indian-streetwear-2027": [
    "colorful Indian fabric textiles",
    "Jodhpur street bazaar India",
  ],
  "draft-winter-session-ai-deepfake-bill": [
    "newsroom journalism editing monitors",
    "broadcast news studio",
  ],
  "indian-genz-gamers-global-esports-map": [
    "esports gaming arena tournament",
    "gaming keyboard headset desk",
  ],
  "beyond-nine-to-five-genz-career-terms": [
    "Cyber City Gurgaon India",
    "Bengaluru buildings skyline",
  ],
  "young-changemakers-solving-urban-problems": [
    "volunteers planting trees campus",
    "students workshop community discussion",
  ],
  "how-genz-revives-indias-living-culture": [
    "Jaipur bazaar market street India",
    "Indian traditional pottery artisan",
  ],
  "small-town-vibes-slow-travel-india": [
    "Himachal Pradesh mountains valley mist",
    "Spiti valley mountains Himalayas",
  ],
  "green-growth-india-sustainable-economy": [
    "solar power plant India desert",
    "wind turbines sunset clean energy",
  ],
  "how-rbi-policy-affects-daily-expenses": [
    "Reserve Bank of India Mumbai",
    "Indian rupee coins currency",
  ],
  "new-job-market-skills-that-matter-genz": [
    "modern business district Hyderabad HITEC",
    "young professionals office discussion",
  ],
  "from-reels-to-real-business-creator-hustle": [
    "filmmaker camera studio lighting",
    "podcast microphone studio setup",
  ],
  "new-age-hustle-indias-gig-work-boom": [
    "Mumbai street traffic evening lights",
    "Bengaluru road traffic India",
  ],
  "high-income-skills-every-genz-should-learn": [
    "programmer coding laptop desk",
    "modern office computer desk monitor",
  ],
};

const SHOW_QUERY_MAP = {
  "bro-simple-bol": ["microphone podcast broadcast", "studio neon portrait"],
  "netaji-just-listen": ["Rashtrapati Bhavan New Delhi", "India parliament architecture"],
  "virasat-flashback": ["Hampi stone chariot temple India", "Humayun Tomb Delhi architecture"],
  "aaj-ka-main-character": ["Jaipur festival portrait India", "street photographer Delhi"],
  "lowkey-awaaz": ["indie band concert stage lights", "acoustic guitar stage concert"],
};

const VIDEO_QUERY_MAP = {
  "is-college-still-worth-it-genz-degrees-jobs": [
    "IIT Madras campus building",
    "university students lecture India",
  ],
  "inside-du-elections-genz-campus-power-game": [
    "Delhi University campus North Campus",
    "university rally crowd campus",
  ],
  "tier-2-startup-boom-founders-leaving-metros": [
    "coworking cafe laptop meeting",
    "modern office team meeting",
  ],
  "silent-mental-health-talks-indian-campuses": [
    "university library study window",
    "rainy campus library interior",
  ],
  "upi-credit-lines-how-bnpl-shapes-youth-spending": [
    "smartphone digital payment shop",
    "street market cafe payment India",
  ],
  "inside-indias-college-esports-arenas": [
    "video game competition stage computers",
    "gaming tournament monitors",
  ],
};

const AUTHOR_QUERY_MAP = {
  "aanya-sharma": ["Wikimedia conference woman speaker portrait", "TEDx speaker woman portrait"],
  "rohan-kulkarni": ["Wikimedia male speaker glasses portrait", "software conference male speaker"],
  "devansh-mehta": ["TED speaker man portrait", "journalist male speaker"],
  "sana-qureshi": ["Wikimedia conference woman portrait", "Indian author speaker festival"],
  "tanya-verma": [
    "Jaipur Literature Festival speaker woman",
    "female journalist conference portrait",
  ],
  "kabir-gill": ["Wikimania 2023 male speaker portrait", "Wikimania attendee man smiling"],
  "meera-nair": ["Wikimania 2023 woman speaker portrait", "female speaker Open Source summit"],
};

function slugifyAuthor(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function stripHtml(raw = "") {
  return raw
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isAllowedLicense(license = "") {
  const low = license.toLowerCase();
  return ALLOWED_LICENSES.some((ok) => low.includes(ok));
}

function hasBlockedTitle(title = "") {
  const low = title.toLowerCase();
  return BLOCKED_TITLE_TERMS.some((term) => low.includes(term));
}

const usedFileTitles = new Set();

async function searchWikimediaImage(queries, { orientation = "landscape" } = {}) {
  for (const query of queries) {
    const params = new URLSearchParams({
      action: "query",
      format: "json",
      generator: "search",
      gsrsearch: `${query} filetype:bitmap`,
      gsrnamespace: "6",
      gsrlimit: "14",
      prop: "imageinfo",
      iiprop: "url|extmetadata|mime|size",
      iiurlwidth: orientation === "portrait" ? "1000" : "1920",
    });

    const apiUrl = `https://commons.wikimedia.org/w/api.php?${params.toString()}`;
    const res = await fetch(apiUrl, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) continue;

    const payload = await res.json();
    const pages = Object.values(payload?.query?.pages ?? {});

    // Score candidates preferring clean JPEG/PNG photographs with matching orientation & free license
    const candidates = pages
      .map((page) => {
        const info = page?.imageinfo?.[0];
        if (!info) return null;
        const mime = info.mime || "";
        if (mime !== "image/jpeg" && mime !== "image/png") return null;
        if (hasBlockedTitle(page.title)) return null;
        if (usedFileTitles.has(page.title)) return null;

        const w = Number(info.width || 0);
        const h = Number(info.height || 0);
        if (w < 640 || h < 480) return null;

        const meta = info.extmetadata || {};
        const license = stripHtml(meta.LicenseShortName?.value || "");
        if (!isAllowedLicense(license)) return null;

        const dateStr = stripHtml(meta.DateTimeOriginal?.value || meta.DateTime?.value || "");
        const yearMatch = `${page.title} ${dateStr}`.match(/\b(1[5-9]\d{2}|20[0-2]\d)\b/);
        if (yearMatch && Number(yearMatch[1]) < 2000) return null;

        const artist = stripHtml(
          meta.Artist?.value || meta.Credit?.value || "Wikimedia Commons contributor"
        );
        const desc = stripHtml(meta.ImageDescription?.value || page.title.replace(/^File:/, ""));
        const downloadUrl = info.thumburl || info.url;
        const sourceUrl =
          info.descriptionurl ||
          `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title)}`;
        if (!downloadUrl) return null;

        const aspect = w / Math.max(1, h);
        let score = 0;
        if (orientation === "landscape") {
          score += aspect >= 1.2 ? 30 : -15;
          if (w >= 1400) score += 20;
        } else if (orientation === "portrait") {
          score += aspect <= 1.05 ? 30 : -5;
        } else {
          score += Math.abs(aspect - 1) < 0.35 ? 25 : 5;
        }
        if (mime === "image/jpeg") score += 10;

        return {
          fileTitle: page.title,
          downloadUrl,
          sourceUrl,
          photographer: artist.slice(0, 90) || "Wikimedia Commons contributor",
          license: license || "Open License",
          description: desc.slice(0, 140),
          width: w,
          height: h,
          score,
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score);

    if (candidates.length > 0) {
      usedFileTitles.add(candidates[0].fileTitle);
      return candidates[0];
    }
  }
  return null;
}

async function downloadToCache(candidate, cacheKey) {
  const safeName = cacheKey.replace(/[^a-z0-9._-]/gi, "_");
  const cachedPath = path.join(RAW_DIR, `${safeName}.img`);

  if (fs.existsSync(cachedPath) && fs.statSync(cachedPath).size > 5000) {
    return fs.readFileSync(cachedPath);
  }

  const res = await fetch(candidate.downloadUrl, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) {
    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, 2500));
      const retry = await fetch(candidate.downloadUrl, {
        headers: { "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(20000),
      });
      if (!retry.ok) throw new Error(`HTTP ${retry.status} for ${candidate.downloadUrl}`);
      const retryBuf = Buffer.from(await retry.arrayBuffer());
      fs.writeFileSync(cachedPath, retryBuf);
      return retryBuf;
    }
    throw new Error(`HTTP ${res.status} for ${candidate.downloadUrl}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(cachedPath, buf);
  return buf;
}

/**
 * Generates an editorial branded duotone fallback image ONLY if network fetch fails.
 */
async function generateEditorialFallback(width, height, title, accentHex = "#294b9f") {
  const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#071436"/>
        <stop offset="55%" stop-color="${accentHex}"/>
        <stop offset="100%" stop-color="#e6242d"/>
      </linearGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#g)"/>
    <circle cx="${Math.round(width * 0.78)}" cy="${Math.round(height * 0.28)}" r="${Math.round(height * 0.24)}" fill="rgba(255,210,31,0.16)"/>
    <text x="50%" y="52%" text-anchor="middle" fill="rgba(255,255,255,0.22)" font-family="sans-serif" font-weight="700" font-size="${Math.round(height * 0.08)}">${title.replace(/[<>&"]/g, "").slice(0, 26)}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

async function buildVariantsAndBlur(
  sourceBuffer,
  specs,
  baseOutNoExt,
  { position = "attention" } = {}
) {
  const created = {};
  for (const { suffix, width, height } of specs) {
    const outWebp = `${baseOutNoExt}${suffix}.webp`;
    const outAvif = `${baseOutNoExt}${suffix}.avif`;

    const pipeline = sharp(sourceBuffer)
      .rotate()
      .resize(width, height, { fit: "cover", position })
      .modulate({ saturation: 1.08 });

    await pipeline.clone().webp({ quality: 72, effort: 5 }).toFile(outWebp);
    await pipeline.clone().avif({ quality: 60, effort: 4 }).toFile(outAvif);
    created[suffix] = outWebp;
  }

  const blurW = specs[0].width >= specs[0].height ? 16 : 12;
  const blurH = Math.max(8, Math.round((blurW * specs[0].height) / specs[0].width));
  const blurBuf = await sharp(sourceBuffer)
    .rotate()
    .resize(blurW, blurH, { fit: "cover", position })
    .webp({ quality: 30 })
    .toBuffer();

  return {
    created,
    blurDataURL: `data:image/webp;base64,${blurBuf.toString("base64")}`,
  };
}

function cleanLegacySvgs(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      cleanLegacySvgs(p);
    } else if (entry.name.endsWith(".svg")) {
      fs.unlinkSync(p);
    }
  }
}

async function runPool(items, concurrency, worker) {
  const queue = [...items];
  const workers = Array.from({ length: concurrency }, async () => {
    while (queue.length > 0) {
      const next = queue.shift();
      if (next) {
        await worker(next);
        await new Promise((r) => setTimeout(r, 400));
      }
    }
  });
  await Promise.all(workers);
}

async function main() {
  fs.mkdirSync(RAW_DIR, { recursive: true });
  for (const sub of ["articles", "authors", "shows", "videos"]) {
    fs.mkdirSync(path.join(MOCK_PUBLIC_DIR, sub), { recursive: true });
  }

  const articles = JSON.parse(fs.readFileSync(ARTICLES_JSON, "utf-8"));
  const shows = JSON.parse(fs.readFileSync(SHOWS_JSON, "utf-8"));
  const videos = JSON.parse(fs.readFileSync(VIDEOS_JSON, "utf-8"));

  const credits = [];
  const uniqueAuthors = Array.from(new Set(articles.map((a) => a.author.name)));
  const authorAssetMap = new Map();

  const onlyArg = process.argv.find((a) => a.startsWith("--only="));
  const onlySet = onlyArg
    ? new Set(
        onlyArg
          .replace("--only=", "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      )
    : null;

  const creditsMap = new Map();
  if (onlySet && fs.existsSync(CREDITS_MD)) {
    for (const line of fs.readFileSync(CREDITS_MD, "utf-8").split("\n")) {
      const m = line.match(
        /^\|\s*`([^`]+)`\s*\|\s*([^|]+)\|\s*([^|]+)\|\s*([^|]+)\|\s*(.+?)\s*\|$/
      );
      if (m) {
        creditsMap.set(m[1], {
          asset: m[1],
          role: m[2].trim(),
          photographer: m[3].trim(),
          license: m[4].trim(),
          url: m[5].trim(),
        });
      }
    }
  }

  console.log(
    `Fetching & processing ${articles.length} articles, ${shows.length} shows, ${videos.length} videos, ${uniqueAuthors.length} authors${onlySet ? ` (only=${Array.from(onlySet).join(",")})` : ""}...`
  );

  // 1. Author portraits (96x96 & 192x192, WebP + AVIF)
  await runPool(uniqueAuthors, 2, async (authorName) => {
    const aSlug = slugifyAuthor(authorName);
    if (onlySet && !onlySet.has(aSlug)) {
      authorAssetMap.set(authorName, { avatar: `/mock/authors/${aSlug}-192.webp` });
      return;
    }
    const queries = AUTHOR_QUERY_MAP[aSlug] || ["young journalist portrait"];
    let buf;
    let info = null;
    try {
      info = await searchWikimediaImage(queries, { orientation: "portrait" });
      if (info) {
        buf = await downloadToCache(info, `author-${aSlug}`);
      }
    } catch (err) {
      console.warn(`Author fetch fallback for ${aSlug}: ${err.message}`);
    }
    if (!buf) {
      buf = await generateEditorialFallback(400, 400, authorName, "#294b9f");
    }

    const baseOut = path.join(MOCK_PUBLIC_DIR, "authors", aSlug);
    const { blurDataURL } = await buildVariantsAndBlur(
      buf,
      [
        { suffix: "-192", width: 192, height: 192 },
        { suffix: "-96", width: 96, height: 96 },
      ],
      baseOut,
      { position: "top" }
    );

    const publicPath = `/mock/authors/${aSlug}-192.webp`;
    authorAssetMap.set(authorName, { avatar: publicPath, blurDataURL });
    credits.push({
      asset: publicPath,
      role: "Author avatar",
      photographer: info?.photographer || "Khabar By GenZ Editorial Graphic",
      license: info?.license || "Brand Original",
      url: info?.sourceUrl || "local-fallback",
    });
    console.log(`  [author] ${aSlug} -> ${info ? info.fileTitle : "fallback"}`);
  });

  // 2. Article hero (1920x1080), card (800x500), and thumb (400x250) WebP + AVIF
  await runPool(articles, 3, async (article) => {
    if (onlySet && !onlySet.has(article.slug)) {
      const aSlug = slugifyAuthor(article.author.name);
      if (onlySet.has(aSlug)) {
        const authorAsset = authorAssetMap.get(article.author.name);
        article.author.avatar = authorAsset?.avatar || article.author.avatar;
        if (authorAsset?.blurDataURL) article.author.blurDataURL = authorAsset.blurDataURL;
      }
      return;
    }
    const queries = ARTICLE_QUERY_MAP[article.slug] || [`India ${article.category} news`];
    let buf;
    let info = null;
    try {
      info = await searchWikimediaImage(queries, { orientation: "landscape" });
      if (info) {
        buf = await downloadToCache(info, `article-${article.slug}`);
      }
    } catch (err) {
      console.warn(`Article fetch fallback for ${article.slug}: ${err.message}`);
    }
    if (!buf) {
      buf = await generateEditorialFallback(1920, 1080, article.title, "#294b9f");
    }

    const baseOut = path.join(MOCK_PUBLIC_DIR, "articles", article.slug);
    const { blurDataURL } = await buildVariantsAndBlur(
      buf,
      [
        { suffix: "-hero", width: 1920, height: 1080 },
        { suffix: "-card", width: 800, height: 500 },
        { suffix: "-thumb", width: 400, height: 250 },
      ],
      baseOut,
      { position: "attention" }
    );

    const heroPublic = `/mock/articles/${article.slug}-hero.webp`;
    const cardPublic = `/mock/articles/${article.slug}-card.webp`;
    const authorAsset = authorAssetMap.get(article.author.name);

    article.author.avatar = authorAsset?.avatar || article.author.avatar;
    if (authorAsset?.blurDataURL) {
      article.author.blurDataURL = authorAsset.blurDataURL;
    }

    article.heroImage.src = heroPublic;
    article.heroImage.blurDataURL = blurDataURL;
    article.heroImage.focalPoint = { x: 50, y: 42 };
    article.thumbnail.src = cardPublic;
    article.thumbnail.blurDataURL = blurDataURL;

    credits.push({
      asset: `${heroPublic} / ${cardPublic}`,
      role: `Article (${article.category})`,
      photographer: info?.photographer || "Khabar By GenZ Editorial Graphic",
      license: info?.license || "Brand Original",
      url: info?.sourceUrl || "local-fallback",
    });
    console.log(`  [article] ${article.slug} -> ${info ? info.fileTitle : "fallback"}`);
  });

  // 3. Shows vertical posters (600x920, WebP + AVIF)
  await runPool(shows, 2, async (show) => {
    if (onlySet && !onlySet.has(show.slug)) return;
    const queries = SHOW_QUERY_MAP[show.slug] || [show.title];
    let buf;
    let info = null;
    try {
      info = await searchWikimediaImage(queries, { orientation: "portrait" });
      if (info) {
        buf = await downloadToCache(info, `show-${show.slug}`);
      }
    } catch (err) {
      console.warn(`Show fetch fallback for ${show.slug}: ${err.message}`);
    }
    if (!buf) {
      buf = await generateEditorialFallback(600, 920, show.title, "#1d3a8a");
    }

    const baseOut = path.join(MOCK_PUBLIC_DIR, "shows", show.slug);
    const { blurDataURL } = await buildVariantsAndBlur(
      buf,
      [{ suffix: "", width: 600, height: 920 }],
      baseOut,
      { position: "attention" }
    );

    show.coverImage = `/mock/shows/${show.slug}.webp`;
    show.blurDataURL = blurDataURL;
    credits.push({
      asset: show.coverImage,
      role: "Show poster",
      photographer: info?.photographer || "Khabar By GenZ Editorial Graphic",
      license: info?.license || "Brand Original",
      url: info?.sourceUrl || "local-fallback",
    });
    console.log(`  [show] ${show.slug} -> ${info ? info.fileTitle : "fallback"}`);
  });

  // 4. Originals 16:9 video thumbnails (1280x720, WebP + AVIF)
  await runPool(videos, 2, async (video) => {
    if (onlySet && !onlySet.has(video.slug)) return;
    const queries = VIDEO_QUERY_MAP[video.slug] || [video.title];
    let buf;
    let info = null;
    try {
      info = await searchWikimediaImage(queries, { orientation: "landscape" });
      if (info) {
        buf = await downloadToCache(info, `video-${video.slug}`);
      }
    } catch (err) {
      console.warn(`Video fetch fallback for ${video.slug}: ${err.message}`);
    }
    if (!buf) {
      buf = await generateEditorialFallback(1280, 720, video.title, "#e6242d");
    }

    const baseOut = path.join(MOCK_PUBLIC_DIR, "videos", video.slug);
    const { blurDataURL } = await buildVariantsAndBlur(
      buf,
      [{ suffix: "", width: 1280, height: 720 }],
      baseOut,
      { position: "attention" }
    );

    video.thumbnail = `/mock/videos/${video.slug}.webp`;
    video.blurDataURL = blurDataURL;
    credits.push({
      asset: video.thumbnail,
      role: "Video thumbnail",
      photographer: info?.photographer || "Khabar By GenZ Editorial Graphic",
      license: info?.license || "Brand Original",
      url: info?.sourceUrl || "local-fallback",
    });
    console.log(`  [video] ${video.slug} -> ${info ? info.fileTitle : "fallback"}`);
  });

  // Remove old placeholder SVGs and write updated JSON + CREDITS.md
  cleanLegacySvgs(MOCK_PUBLIC_DIR);

  fs.writeFileSync(ARTICLES_JSON, `${JSON.stringify(articles, null, 2)}\n`, "utf-8");
  fs.writeFileSync(SHOWS_JSON, `${JSON.stringify(shows, null, 2)}\n`, "utf-8");
  fs.writeFileSync(VIDEOS_JSON, `${JSON.stringify(videos, null, 2)}\n`, "utf-8");

  for (const c of credits) {
    creditsMap.set(c.asset, c);
  }
  const mergedCredits = Array.from(creditsMap.values());

  const lines = [
    "# Editorial Media Credits",
    "",
    "All local mock photography under `public/mock/` was fetched cleanly from open-licensed Wikimedia Commons assets, cropped and optimized locally with `sharp` into WebP + AVIF formats (zero hotlinking).",
    "",
    "| Asset | Usage | Photographer / Creator | License | Source |",
    "| --- | --- | --- | --- | --- |",
    ...mergedCredits
      .sort((a, b) => a.asset.localeCompare(b.asset))
      .map(
        (c) =>
          `| \`${c.asset}\` | ${c.role} | ${c.photographer.replace(/\|/g, "/")} | ${c.license.replace(/\|/g, "/")} | ${c.url} |`
      ),
    "",
  ];
  fs.writeFileSync(CREDITS_MD, lines.join("\n"), "utf-8");
  console.log(
    `Updated JSON collections, removed legacy SVGs, and wrote ${CREDITS_MD} (${mergedCredits.length} rows).`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
