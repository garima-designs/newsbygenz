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

async function translateBatchWithGoogle(items, apiKey) {
  if (items.length === 0) return { translations: [], characters: 0 };
  const characters = items.reduce((sum, s) => sum + s.length, 0);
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
  if (!res.ok) {
    throw new Error(`Translation provider returned HTTP ${res.status}.`);
  }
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

  const provider = (process.env.TRANSLATE_PROVIDER || "none").trim().toLowerCase();
  const apiKey = (process.env.GOOGLE_TRANSLATE_API_KEY || "").trim();
  if (confirm && (provider !== "google" || !apiKey)) {
    throw new Error(
      "Auto-translation is not configured (set TRANSLATE_PROVIDER=google and GOOGLE_TRANSLATE_API_KEY)."
    );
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
        providerConfigured: provider === "google" && Boolean(apiKey),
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
    const res = await translateBatchWithGoogle(
      catNameTargets.map((c) => c.label),
      apiKey
    );
    totalChars += res.characters;
    for (let i = 0; i < catNameTargets.length; i += 1) {
      const cat = catNameTargets[i];
      const val = (res.translations[i] || "").trim();
      if (val) {
        await categoriesCol.updateOne(
          {
            _id: cat._id,
            $or: [{ labelHi: { $exists: false } }, { labelHi: "" }, { labelHi: null }],
          },
          { $set: { labelHi: val } }
        );
      }
    }
  }

  if (catDescTargets.length > 0) {
    const res = await translateBatchWithGoogle(
      catDescTargets.map((c) => c.description),
      apiKey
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
    const batchSize = 50;
    for (let start = 0; start < tagTargets.length; start += batchSize) {
      const slice = tagTargets.slice(start, start + batchSize);
      const res = await translateBatchWithGoogle(
        slice.map((t) => t.name),
        apiKey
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
