/**
 * Populates empty Hindi names for Categories, Tags, and Authors without overwriting
 * existing custom Hindi values (only known typo defaults like "जिला एनर्टैनमेंट" are repaired).
 *
 * Usage:
 *   node scripts/seed-hindi-names.mjs [--confirm] [--i-know-this-is-production]
 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import mongoose from "mongoose";
import {
  KNOWN_HINDI_TYPOS,
  OFFICIAL_CATEGORY_HINDI_MAP,
  OFFICIAL_CATEGORY_LABEL_TO_HINDI,
  transliterateAuthorName,
  translateRoleViaGlossary,
  translateTagViaGlossary,
} from "./hindi-seed-helpers.mjs";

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
    q: text,
  });
  const res = await fetch(
    `https://translate.googleapis.com/translate_a/single?${params.toString()}`,
    {
      method: "GET",
      headers: { "user-agent": USER_AGENT },
      signal: AbortSignal.timeout(10_000),
    }
  );
  if (!res.ok) throw new Error(`Free translation endpoint returned HTTP ${res.status}.`);
  const payload = await res.json();
  if (!Array.isArray(payload) || !Array.isArray(payload[0])) {
    throw new Error("Unexpected response from free translation endpoint.");
  }
  return payload[0]
    .filter((row) => Array.isArray(row) && typeof row[0] === "string")
    .map((row) => row[0])
    .join("");
}

async function translateUnknownTags(items) {
  const driver = (process.env.TRANSLATE_PROVIDER || "free").trim().toLowerCase();
  if (items.length === 0 || driver === "none") return new Map();
  const out = new Map();

  if (driver === "google") {
    const apiKey = (process.env.GOOGLE_TRANSLATE_API_KEY || "").trim();
    if (!apiKey) return out;
    const res = await fetch("https://translation.googleapis.com/language/translate/v2", {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({ q: items, source: "en", target: "hi", format: "text" }),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) {
      const json = await res.json();
      const rows = json?.data?.translations ?? [];
      items.forEach((name, idx) => {
        const translated =
          typeof rows[idx]?.translatedText === "string" ? rows[idx].translatedText.trim() : "";
        if (translated) out.set(name, translated);
      });
    }
    return out;
  }

  for (let i = 0; i < items.length; i += 1) {
    if (i > 0) await sleep(450);
    try {
      const translated = (await translateSingleFree(items[i])).trim();
      if (translated) out.set(items[i], translated);
    } catch {
      // Non-fatal fallback; keep dry/safe
    }
  }
  return out;
}

export async function runSeedHindiNames({ confirm = false, allowProduction = false } = {}) {
  if (!process.env.MONGODB_URI?.trim()) {
    loadEnvIfPresent();
  }
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) throw new Error("MONGODB_URI is required.");

  const dbName = (process.env.MONGODB_DB || extractDbName(uri) || "").trim();
  const isDevOrTest = /_(dev|test)$/i.test(dbName);
  if (confirm && !isDevOrTest && !allowProduction) {
    throw new Error(
      `Refusing to write to database "${dbName}" without --i-know-this-is-production.`
    );
  }

  const shouldDisconnect = mongoose.connection.readyState === 0;
  if (shouldDisconnect) {
    await mongoose.connect(uri, { dbName: dbName || undefined, serverSelectionTimeoutMS: 8000 });
  }

  try {
    const db = mongoose.connection.db;
    const categoriesCol = db.collection("categories");
    const tagsCol = db.collection("tags");
    const usersCol = db.collection("users");

    const [categories, tags, users] = await Promise.all([
      categoriesCol.find({}).toArray(),
      tagsCol.find({}).toArray(),
      usersCol.find({}).toArray(),
    ]);

    const categoryUpdates = [];
    for (const cat of categories) {
      const currentLabelHi = String(cat.labelHi || cat.nameHi || "").trim();
      const targetHi =
        OFFICIAL_CATEGORY_HINDI_MAP[String(cat.slug || "").toLowerCase()] ||
        OFFICIAL_CATEGORY_LABEL_TO_HINDI[
          String(cat.label || "")
            .trim()
            .toLowerCase()
        ] ||
        "";
      if (!targetHi) continue;
      if (
        !currentLabelHi ||
        KNOWN_HINDI_TYPOS.has(currentLabelHi) ||
        !String(cat.nameHi || "").trim()
      ) {
        const nextLabelHi =
          !currentLabelHi || KNOWN_HINDI_TYPOS.has(currentLabelHi) ? targetHi : currentLabelHi;
        const nextNameHi = String(cat.nameHi || "").trim() || nextLabelHi;
        if (nextLabelHi !== cat.labelHi || nextNameHi !== cat.nameHi) {
          categoryUpdates.push({
            _id: cat._id,
            slug: cat.slug,
            label: cat.label,
            from: cat.labelHi || "",
            labelHi: nextLabelHi,
            nameHi: nextNameHi,
          });
        }
      }
    }

    const tagGlossaryUpdates = [];
    const unknownTagNames = [];
    for (const tag of tags) {
      if (String(tag.nameHi || "").trim()) continue;
      const glossaryMatch = translateTagViaGlossary(tag.name);
      if (glossaryMatch) {
        tagGlossaryUpdates.push({
          _id: tag._id,
          name: tag.name,
          nameHi: glossaryMatch,
          source: "glossary",
        });
      } else if (tag.name?.trim()) {
        unknownTagNames.push({ _id: tag._id, name: tag.name.trim() });
      }
    }

    const authorUpdates = [];
    for (const user of users) {
      const existingNameHi = String(user.nameHi || "").trim();
      const existingTitleHi = String(user.authorTitleHi || user.roleHi || "").trim();
      const nextNameHi = existingNameHi || transliterateAuthorName(user.name);
      const nextTitleHi = existingTitleHi || translateRoleViaGlossary(user.authorTitle);

      const patch = {};
      if (!existingNameHi && nextNameHi) patch.nameHi = nextNameHi;
      if (!String(user.authorTitleHi || "").trim() && nextTitleHi)
        patch.authorTitleHi = nextTitleHi;
      if (!String(user.roleHi || "").trim() && nextTitleHi) patch.roleHi = nextTitleHi;

      if (Object.keys(patch).length > 0) {
        authorUpdates.push({
          _id: user._id,
          name: user.name,
          authorTitle: user.authorTitle || "",
          ...patch,
        });
      }
    }

    if (!confirm) {
      return {
        mode: "dry-run",
        dbName,
        pendingCategories: categoryUpdates,
        pendingGlossaryTags: tagGlossaryUpdates,
        pendingTranslatedTags: unknownTagNames.map((t) => ({
          name: t.name,
          note: "will translate on --confirm",
        })),
        pendingAuthors: authorUpdates,
      };
    }

    for (const upd of categoryUpdates) {
      await categoriesCol.updateOne(
        { _id: upd._id },
        { $set: { labelHi: upd.labelHi, nameHi: upd.nameHi } }
      );
    }

    for (const upd of tagGlossaryUpdates) {
      await tagsCol.updateOne(
        { _id: upd._id, $or: [{ nameHi: { $exists: false } }, { nameHi: "" }, { nameHi: null }] },
        { $set: { nameHi: upd.nameHi } }
      );
    }

    const translatedMap = await translateUnknownTags(unknownTagNames.map((t) => t.name));
    let translatedTagCount = 0;
    for (const item of unknownTagNames) {
      const val = translatedMap.get(item.name);
      if (!val) continue;
      await tagsCol.updateOne(
        { _id: item._id, $or: [{ nameHi: { $exists: false } }, { nameHi: "" }, { nameHi: null }] },
        { $set: { nameHi: val } }
      );
      translatedTagCount += 1;
    }

    for (const upd of authorUpdates) {
      const setDoc = {};
      if (upd.nameHi) setDoc.nameHi = upd.nameHi;
      if (upd.authorTitleHi) setDoc.authorTitleHi = upd.authorTitleHi;
      if (upd.roleHi) setDoc.roleHi = upd.roleHi;
      if (Object.keys(setDoc).length > 0) {
        await usersCol.updateOne({ _id: upd._id }, { $set: setDoc });
      }
    }

    return {
      mode: "confirmed",
      dbName,
      updatedCategories: categoryUpdates.length,
      updatedGlossaryTags: tagGlossaryUpdates.length,
      updatedTranslatedTags: translatedTagCount,
      updatedAuthors: authorUpdates.length,
    };
  } finally {
    if (shouldDisconnect) {
      await mongoose.disconnect();
    }
  }
}

const isEntrypoint =
  process.argv[1] &&
  path.resolve(process.argv[1]) ===
    path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));

if (isEntrypoint) {
  const args = process.argv.slice(2);
  const confirm = args.includes("--confirm");
  const allowProduction = args.includes("--i-know-this-is-production");
  runSeedHindiNames({ confirm, allowProduction })
    .then((summary) => {
      console.log(JSON.stringify(summary, null, 2));
      if (summary.mode === "dry-run") {
        console.log("\nDry-run only. Re-run with --confirm to apply changes.");
      }
      process.exit(0);
    })
    .catch((err) => {
      console.error("seed-hindi-names failed:", err instanceof Error ? err.message : String(err));
      process.exit(1);
    });
}
