import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";

function loadEnvLocal() {
  for (const name of [".env.local", ".env"]) {
    const filePath = path.join(process.cwd(), name);
    if (!fs.existsSync(filePath)) continue;
    const raw = fs.readFileSync(filePath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed
        .slice(eq + 1)
        .trim()
        .replace(/^["']|["']$/g, "");
      if (!(key in process.env) && val !== "") {
        process.env[key] = val;
      }
    }
  }
}

function extractDbNameFromUri(uri) {
  try {
    const normalized = uri
      .replace(/^mongodb\+srv:\/\//, "https://")
      .replace(/^mongodb:\/\//, "http://");
    return new URL(normalized).pathname.replace(/^\//, "").trim();
  } catch {
    return "";
  }
}

const FILENAME_ALT_PATTERNS = [
  /^whatsapp\s+image\b/i,
  /^(img|dsc|pxl|mvimg|vid|dji|gopro|cam|photo|image|pic|file)[_\s-]?\d+/i,
  /^screenshot[\s_-]?\d*/i,
  /^cropped-image$/i,
  /^unnamed(\.\w+)?$/i,
  /\.(jpe?g|png|webp|avif|gif|heic|heif|bmp|tiff?)$/i,
  /^e2e[-_](cover|body|avatar)/i,
];

function stripMarkup(html) {
  return String(html || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function looksLikeFilenameAlt(value) {
  const clean = String(value || "").trim();
  if (!clean) return false;
  if (FILENAME_ALT_PATTERNS.some((rx) => rx.test(clean))) return true;
  if (/^\d{4}[-_]\d{2}[-_]\d{2}[-_\s]+at[-_\s]+\d+/i.test(clean)) return true;
  return false;
}

export function deriveAlt({
  caption,
  headline,
  fallback = "Editorial photograph",
  maxLength = 125,
}) {
  const trimClean = (raw) => {
    const text = stripMarkup(raw);
    if (!text || looksLikeFilenameAlt(text)) return "";
    if (text.length <= maxLength) return text;
    const sliced = text.slice(0, maxLength).trim();
    const lastSpace = sliced.lastIndexOf(" ");
    return (lastSpace > Math.floor(maxLength * 0.6) ? sliced.slice(0, lastSpace) : sliced).trim();
  };

  return trimClean(caption) || trimClean(headline) || trimClean(fallback) || "Editorial photograph";
}

function fixBodyImgAlts(html, headline) {
  if (!html || typeof html !== "string") return { html, changed: 0 };
  let changed = 0;
  const updated = html.replace(/<img\b([^>]*)>/gi, (full, attrs) => {
    const altMatch = attrs.match(/\balt=(["'])(.*?)\1/i);
    const captionMatch = attrs.match(/\bdata-caption=(["'])(.*?)\1/i);
    const currentAlt = altMatch?.[2] ?? "";
    if (currentAlt.trim() && !looksLikeFilenameAlt(currentAlt)) {
      return full;
    }
    const nextAlt = deriveAlt({
      caption: captionMatch?.[2],
      headline,
      fallback: "Editorial photograph",
    }).replace(/"/g, "&quot;");
    changed += 1;
    if (altMatch) {
      return full.replace(/\balt=(["'])(.*?)\1/i, `alt="${nextAlt}"`);
    }
    return `<img alt="${nextAlt}"${attrs}>`;
  });
  return { html: updated, changed };
}

async function main() {
  loadEnvLocal();
  const args = process.argv.slice(2);
  const confirm = args.includes("--confirm");
  const allowProd = args.includes("--i-know-this-is-production");

  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    console.error("MONGODB_URI is required.");
    process.exit(1);
  }
  const dbName = process.env.MONGODB_DB?.trim() || extractDbNameFromUri(uri);
  if (!dbName || (!dbName.endsWith("_dev") && !dbName.endsWith("_test"))) {
    if (!allowProd) {
      console.error(
        `Refusing to run against "${dbName || "(unset)"}" without --i-know-this-is-production.`
      );
      process.exit(1);
    }
  }

  await mongoose.connect(uri, dbName ? { dbName } : {});

  try {
    const db = mongoose.connection.db;
    const articles = await db.collection("articles").find({}).toArray();
    const articleTitleByUrl = new Map();

    let articleUpdates = 0;
    let bodyImgsUpdated = 0;

    for (const art of articles) {
      const headlineEn = art.title || art.titleHi || "";
      const headlineHi = art.translations?.hi?.title || art.titleHi || headlineEn;
      if (art.heroImage?.src && headlineEn) articleTitleByUrl.set(art.heroImage.src, headlineEn);
      if (art.thumbnail?.src && headlineEn) articleTitleByUrl.set(art.thumbnail.src, headlineEn);

      const $set = {};

      const curHeroAlt = art.heroImage?.alt ?? "";
      if (art.heroImage && (!curHeroAlt.trim() || looksLikeFilenameAlt(curHeroAlt))) {
        $set["heroImage.alt"] = deriveAlt({
          caption: art.heroImage.caption,
          headline: headlineEn,
        });
      }

      const curThumbAlt = art.thumbnail?.alt ?? "";
      if (art.thumbnail && (!curThumbAlt.trim() || looksLikeFilenameAlt(curThumbAlt))) {
        $set["thumbnail.alt"] = deriveAlt({
          caption: art.heroImage?.caption,
          headline: headlineEn,
        });
      }

      const hi = art.translations?.hi;
      if (hi && (hi.title || hi.body)) {
        const curHiAlt = hi.coverAlt ?? "";
        if (!curHiAlt.trim() || looksLikeFilenameAlt(curHiAlt)) {
          $set["translations.hi.coverAlt"] = deriveAlt({
            caption: hi.coverCaption,
            headline: headlineHi,
          });
        }
      }

      for (const field of ["body", "bodyHi"]) {
        if (typeof art[field] === "string" && art[field]) {
          const res = fixBodyImgAlts(art[field], field === "bodyHi" ? headlineHi : headlineEn);
          if (res.changed > 0) {
            $set[field] = res.html;
            bodyImgsUpdated += res.changed;
          }
        }
      }
      if (typeof hi?.body === "string" && hi.body) {
        const res = fixBodyImgAlts(hi.body, headlineHi);
        if (res.changed > 0) {
          $set["translations.hi.body"] = res.html;
          bodyImgsUpdated += res.changed;
        }
      }

      if (Object.keys($set).length > 0) {
        articleUpdates += 1;
        console.log(
          `${confirm ? "[UPDATE]" : "[DRY-RUN]"} Article "${art.slug}": ${Object.keys($set).join(", ")}`
        );
        if (confirm) {
          await db.collection("articles").updateOne({ _id: art._id }, { $set });
        }
      }
    }

    const mediaDocs = await db.collection("media").find({}).toArray();
    let mediaUpdates = 0;
    for (const m of mediaDocs) {
      const curAlt = m.alt ?? "";
      if (!curAlt.trim() || looksLikeFilenameAlt(curAlt)) {
        const nextAlt = deriveAlt({
          caption: m.caption,
          headline: articleTitleByUrl.get(m.url) || articleTitleByUrl.get(m.secure_url),
          fallback: "Editorial media asset",
        });
        mediaUpdates += 1;
        console.log(
          `${confirm ? "[UPDATE]" : "[DRY-RUN]"} Media "${m.filename}": "${curAlt}" -> "${nextAlt}"`
        );
        if (confirm) {
          await db.collection("media").updateOne({ _id: m._id }, { $set: { alt: nextAlt } });
        }
      }
    }

    console.log(
      `\nSummary (${confirm ? "APPLIED" : "DRY-RUN"}): articles=${articleUpdates}, inlineImgs=${bodyImgsUpdated}, media=${mediaUpdates}`
    );
    if (!confirm) {
      console.log(
        "Re-run with --confirm (plus --i-know-this-is-production for live DBs) to apply."
      );
    }
  } finally {
    await mongoose.disconnect();
  }
}

const isCli = process.argv[1] && path.resolve(process.argv[1]).endsWith("fix-image-alts.mjs");
if (isCli) {
  main().catch((err) => {
    console.error("[fix-image-alts] Failed:", err);
    process.exit(1);
  });
}
