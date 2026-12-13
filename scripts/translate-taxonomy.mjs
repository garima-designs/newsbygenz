import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import { OFFICIAL_CATEGORY_HINDI_MAP, translateTagViaGlossary } from "./hindi-seed-helpers.mjs";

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

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function translateSingleFree(text) {
  const params = new URLSearchParams({
    client: "gtx",
    sl: "en",
    tl: "hi",
    dt: "t",
  });
  let res;
  if (text.length > 400) {
    const body = new URLSearchParams();
    body.set("q", text);
    res = await fetch(`https://translate.googleapis.com/translate_a/single?${params.toString()}`, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded;charset=UTF-8",
        "user-agent": USER_AGENT,
      },
      body: body.toString(),
      signal: AbortSignal.timeout(10_000),
    });
  } else {
    params.set("q", text);
    res = await fetch(`https://translate.googleapis.com/translate_a/single?${params.toString()}`, {
      method: "GET",
      headers: { "user-agent": USER_AGENT },
      signal: AbortSignal.timeout(10_000),
    });
  }
  if (!res.ok) throw new Error(`Free translation endpoint returned HTTP ${res.status}.`);
  const payload = await res.json();
  if (!Array.isArray(payload) || !Array.isArray(payload[0])) {
    throw new Error("Unexpected response structure from free translation endpoint.");
  }
  return payload[0]
    .filter((row) => Array.isArray(row) && typeof row[0] === "string")
    .map((row) => row[0])
    .join("");
}

async function translateItems(items, driver) {
  if (items.length === 0) return { translations: [], characters: 0 };
  const characters = items.reduce((sum, s) => sum + s.length, 0);

  if (driver === "google") {
    const apiKey = (process.env.GOOGLE_TRANSLATE_API_KEY || "").trim();
    const res = await fetch("https://translation.googleapis.com/language/translate/v2", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        q: items,
        source: "en",
        target: "hi",
        format: "text",
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Translation provider returned HTTP ${res.status}.`);
    const json = await res.json();
    const rows = json?.data?.translations;
    if (!Array.isArray(rows) || rows.length !== items.length) {
      throw new Error("Translation provider returned mismatched translation count.");
    }
    return {
      translations: rows.map((r, i) =>
        typeof r?.translatedText === "string" ? r.translatedText : items[i]
      ),
      characters,
    };
  }

  if (driver === "libretranslate") {
    const baseUrl = (process.env.LIBRETRANSLATE_URL || "http://127.0.0.1:5000").replace(/\/+$/, "");
    const apiKey = (process.env.LIBRETRANSLATE_API_KEY || "").trim();
    const translations = [];
    for (const q of items) {
      const res = await fetch(`${baseUrl}/translate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          q,
          source: "en",
          target: "hi",
          format: "text",
          ...(apiKey ? { api_key: apiKey } : {}),
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`LibreTranslate returned HTTP ${res.status}.`);
      const json = await res.json();
      translations.push(typeof json?.translatedText === "string" ? json.translatedText : q);
    }
    return { translations, characters };
  }

  // Default "free": one at a time with 450ms pause between requests
  const translations = [];
  for (let i = 0; i < items.length; i += 1) {
    if (i > 0) await sleep(500);
    translations.push(await translateSingleFree(items[i]));
  }
  return { translations, characters };
}

async function main() {
  loadEnvIfPresent();
  const args = process.argv.slice(2);
  const confirm = args.includes("--confirm");
  const allowProd = args.includes("--i-know-this-is-production");

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is required.");
  }
  const dbName = (process.env.MONGODB_DB || extractDbName(uri) || "").trim();
  const isDevOrTest = /_(dev|test)$/i.test(dbName);
  if (confirm && !isDevOrTest && !allowProd) {
    throw new Error(
      `Refusing to write to database "${dbName}" without --i-know-this-is-production.`
    );
  }

  const rawDriver = (process.env.TRANSLATE_PROVIDER || "free").trim().toLowerCase();
  const driver = ["free", "libretranslate", "google", "none"].includes(rawDriver)
    ? rawDriver
    : "free";
  const googleKey = (process.env.GOOGLE_TRANSLATE_API_KEY || "").trim();
  const providerConfigured =
    driver === "free" ||
    (driver === "libretranslate" &&
      /^https?:\/\//i.test(process.env.LIBRETRANSLATE_URL || "http://127.0.0.1:5000")) ||
    (driver === "google" && Boolean(googleKey));

  if (confirm && !providerConfigured) {
    throw new Error(`Translation provider "${driver}" is disabled or missing configuration.`);
  }

  await mongoose.connect(uri, { dbName: dbName || undefined });
  const db = mongoose.connection.db;
  const categoriesCol = db.collection("categories");
  const tagsCol = db.collection("tags");

  const categories = await categoriesCol.find({}).sort({ order: 1 }).toArray();
  const tags = await tagsCol.find({}).sort({ name: 1 }).toArray();

  const catNameTargets = categories.filter(
    (c) => c.label?.trim() && !String(c.labelHi || "").trim()
  );
  const catDescTargets = categories.filter(
    (c) => c.description?.trim() && !String(c.descriptionHi || "").trim()
  );
  const tagTargets = tags.filter((t) => t.name?.trim() && !String(t.nameHi || "").trim());

  console.log(
    JSON.stringify(
      {
        mode: confirm ? "APPLY" : "DRY-RUN",
        dbName,
        driver,
        providerConfigured,
        pendingCategoryNames: catNameTargets.map((c) => ({ slug: c.slug, label: c.label })),
        pendingCategoryDescriptions: catDescTargets.map((c) => ({
          slug: c.slug,
          description: c.description,
        })),
        pendingTags: tagTargets.map((t) => ({ slug: t.slug, name: t.name })),
      },
      null,
      2
    )
  );

  if (!confirm) {
    console.log("\nDry-run complete. Re-run with --confirm to apply Hindi translations.");
    await mongoose.disconnect();
    return;
  }

  let totalChars = 0;

  if (catNameTargets.length > 0) {
    const glossaryCats = [];
    const remainingCats = [];
    for (const cat of catNameTargets) {
      const preset = OFFICIAL_CATEGORY_HINDI_MAP[String(cat.slug || "").toLowerCase()];
      if (preset) glossaryCats.push({ cat, val: preset });
      else remainingCats.push(cat);
    }
    for (const item of glossaryCats) {
      await categoriesCol.updateOne(
        {
          _id: item.cat._id,
          $or: [{ labelHi: { $exists: false } }, { labelHi: "" }, { labelHi: null }],
        },
        { $set: { labelHi: item.val, nameHi: item.val } }
      );
    }
    if (remainingCats.length > 0) {
      const res = await translateItems(
        remainingCats.map((c) => c.label),
        driver
      );
      totalChars += res.characters;
      for (let i = 0; i < remainingCats.length; i += 1) {
        const cat = remainingCats[i];
        const val = (res.translations[i] || "").trim();
        if (val) {
          await categoriesCol.updateOne(
            {
              _id: cat._id,
              $or: [{ labelHi: { $exists: false } }, { labelHi: "" }, { labelHi: null }],
            },
            { $set: { labelHi: val, nameHi: val } }
          );
        }
      }
    }
  }

  if (catDescTargets.length > 0) {
    const res = await translateItems(
      catDescTargets.map((c) => c.description),
      driver
    );
    totalChars += res.characters;
    for (let i = 0; i < catDescTargets.length; i += 1) {
      const cat = catDescTargets[i];
      const val = (res.translations[i] || "").trim();
      if (val) {
        await categoriesCol.updateOne(
          {
            _id: cat._id,
            $or: [
              { descriptionHi: { $exists: false } },
              { descriptionHi: "" },
              { descriptionHi: null },
            ],
          },
          { $set: { descriptionHi: val } }
        );
      }
    }
  }

  if (tagTargets.length > 0) {
    const glossaryTags = [];
    const remoteTagTargets = [];
    for (const tag of tagTargets) {
      const preset = translateTagViaGlossary(tag.name);
      if (preset) glossaryTags.push({ tag, val: preset });
      else remoteTagTargets.push(tag);
    }
    for (const item of glossaryTags) {
      await tagsCol.updateOne(
        {
          _id: item.tag._id,
          $or: [{ nameHi: { $exists: false } }, { nameHi: "" }, { nameHi: null }],
        },
        { $set: { nameHi: item.val } }
      );
    }
    const batchSize = 50;
    for (let start = 0; start < remoteTagTargets.length; start += batchSize) {
      const slice = remoteTagTargets.slice(start, start + batchSize);
      const res = await translateItems(
        slice.map((t) => t.name),
        driver
      );
      totalChars += res.characters;
      for (let i = 0; i < slice.length; i += 1) {
        const tag = slice[i];
        const val = (res.translations[i] || "").trim();
        if (val) {
          await tagsCol.updateOne(
            {
              _id: tag._id,
              $or: [{ nameHi: { $exists: false } }, { nameHi: "" }, { nameHi: null }],
            },
            { $set: { nameHi: val } }
          );
        }
      }
    }
  }

  if (totalChars > 0) {
    const now = new Date();
    const month = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
    const settingsCol = db.collection("settings");
    const existingUsage = await settingsCol.findOne({ key: "translationUsage" });
    if (existingUsage?.value?.month === month) {
      await settingsCol.updateOne(
        { key: "translationUsage" },
        {
          $inc: { "value.charactersUsed": totalChars },
          $set: { "value.lastUpdatedAt": now.toISOString() },
        }
      );
    } else {
      await settingsCol.updateOne(
        { key: "translationUsage" },
        {
          $set: {
            key: "translationUsage",
            value: { month, charactersUsed: totalChars, lastUpdatedAt: now.toISOString() },
          },
        },
        { upsert: true }
      );
    }
  }

  console.log(`\nApplied taxonomy translations successfully (${totalChars} characters used).`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error("translate-taxonomy failed:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
