import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";

function loadEnvIfPresent() {
  for (const file of [".env.local", ".env"]) {
    const full = path.join(process.cwd(), file);
    if (fs.existsSync(full) && typeof process.loadEnvFile === "function") {
      process.loadEnvFile(full);
      break;
    }
  }
}

function extractDbName(uri) {
  try {
    const normalized = uri
      .replace(/^mongodb\+srv:\/\//, "https://")
      .replace(/^mongodb:\/\//, "http://");
    return new URL(normalized).pathname.replace(/^\//, "").trim();
  } catch {
    return "";
  }
}

function computeHindiReadTime(body = "") {
  const plain = String(body)
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain) return 1;
  const words = plain.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 160));
}

async function run() {
  loadEnvIfPresent();
  const confirm = process.argv.includes("--confirm");
  const allowProd = process.argv.includes("--i-know-this-is-production");
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    console.error("MONGODB_URI is not configured in environment.");
    process.exit(1);
  }

  const dbName = extractDbName(uri);
  const isSafeName = dbName.endsWith("_dev") || dbName.endsWith("_test");
  if (!isSafeName && !allowProd) {
    console.error(
      `Refusing to run migrate-bilingual on database "${dbName || "unknown"}". Pass --i-know-this-is-production if intentional.`
    );
    process.exit(1);
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  const articlesCol = mongoose.connection.db.collection("articles");
  const docs = await articlesCol.find({}).toArray();

  let candidates = 0;
  let updated = 0;

  for (const doc of docs) {
    const existingHi = doc.translations?.hi ?? {};
    const hiTitle = String(existingHi.title || doc.titleHi || "").trim();
    const hiStandfirst = String(existingHi.standfirst || doc.excerptHi || "").trim();
    const hiBody = String(existingHi.body || doc.bodyHi || "").trim();
    const hiHighlight = String(existingHi.heroHighlight || doc.titleHighlightHi || "").trim();
    const hiPullQuote = String(existingHi.pullQuote || doc.pullQuoteHi || "").trim();

    const needsDisplayMode = doc.displayMode !== "toggle" && doc.displayMode !== "stacked";
    const needsTranslationsSync =
      !doc.translations?.hi ||
      Boolean(
        (hiTitle && existingHi.title !== hiTitle) ||
        (hiStandfirst && existingHi.standfirst !== hiStandfirst) ||
        (hiBody && existingHi.body !== hiBody)
      );

    if (!needsDisplayMode && !needsTranslationsSync) {
      continue;
    }

    candidates += 1;
    if (confirm) {
      await articlesCol.updateOne(
        { _id: doc._id },
        {
          $set: {
            displayMode: needsDisplayMode ? "toggle" : doc.displayMode,
            "translations.hi": {
              title: hiTitle,
              standfirst: hiStandfirst,
              body: hiBody,
              heroHighlight: hiHighlight,
              keyPoints: Array.isArray(existingHi.keyPoints) ? existingHi.keyPoints : [],
              pullQuote: hiPullQuote,
              coverAlt: String(existingHi.coverAlt || ""),
              coverCaption: String(existingHi.coverCaption || ""),
              seoTitle: String(existingHi.seoTitle || ""),
              seoDescription: String(existingHi.seoDescription || ""),
              readTimeMinutes: computeHindiReadTime(hiBody),
            },
          },
        }
      );
      updated += 1;
    }
  }

  console.log(
    JSON.stringify(
      {
        mode: confirm ? "confirm" : "dry-run",
        database: dbName,
        scanned: docs.length,
        candidates,
        updated,
      },
      null,
      2
    )
  );
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
