/**
 * Inserts or removes temporary sample Shows in MongoDB for testing/screenshots.
 * Strictly marks records with `isSample: true` so real shows and articles are untouched.
 *
 * Usage:
 *   node scripts/sample-shows.mjs [--confirm] [--i-know-this-is-production]
 *   node scripts/sample-shows.mjs --remove [--confirm] [--i-know-this-is-production]
 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import mongoose from "mongoose";

function loadEnvIfPresent() {
  for (const file of [".env.local", ".env"]) {
    const full = path.join(process.cwd(), file);
    if (!fs.existsSync(full)) continue;
    const raw = fs.readFileSync(full, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const k = trimmed.slice(0, eq).trim();
      let v = trimmed.slice(eq + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

function resolveTargetDbName(uri) {
  try {
    const parsed = new URL(uri);
    return parsed.pathname.replace(/^\//, "");
  } catch {
    return "";
  }
}

export function buildSampleShowRecords() {
  return [
    {
      slug: "sample-show-pulse-check",
      title: "[TEST] Pulse Check",
      titleHi: "[TEST] पल्स चेक",
      coverImage: "",
      gradient: "show-gradient-purple",
      order: 90,
      link: "",
      published: true,
      showOnHomepage: true,
      isSample: true,
    },
    {
      slug: "sample-show-street-mic",
      title: "[TEST] Street Mic",
      titleHi: "[TEST] स्ट्रीट माइक",
      coverImage: "",
      gradient: "show-gradient-crimson",
      order: 91,
      link: "",
      published: true,
      showOnHomepage: true,
      isSample: true,
    },
    {
      slug: "sample-show-fact-brief",
      title: "[TEST] Fact Brief",
      titleHi: "[TEST] फ़ैक्ट ब्रीफ़",
      coverImage: "",
      gradient: "show-gradient-sunset",
      order: 92,
      link: "",
      published: true,
      showOnHomepage: true,
      isSample: true,
    },
  ];
}

export async function runSampleShows({
  remove = false,
  confirm = false,
  allowProduction = false,
} = {}) {
  if (!process.env.MONGODB_URI?.trim()) {
    loadEnvIfPresent();
  }
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("MONGODB_URI is required.");
  }

  const dbName = resolveTargetDbName(uri) || mongoose.connection.name;
  const isSafeDb = dbName.endsWith("_dev") || dbName.endsWith("_test");
  if (!isSafeDb && !allowProduction && confirm) {
    throw new Error(
      `Refusing to write to "${dbName}" (must end with _dev or _test, or pass --i-know-this-is-production).`
    );
  }

  const shouldDisconnect = mongoose.connection.readyState === 0;
  if (shouldDisconnect) {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  }

  try {
    const showsCollection = mongoose.connection.db.collection("shows");

    if (remove) {
      const sampleDocs = await showsCollection
        .find({ isSample: true }, { projection: { _id: 1, slug: 1, title: 1 } })
        .toArray();

      if (!confirm) {
        return {
          mode: "dry-run",
          action: "remove",
          dbName,
          matchedCount: sampleDocs.length,
          deletedCount: 0,
          items: sampleDocs.map((d) => ({ slug: d.slug, title: d.title })),
        };
      }

      const result = await showsCollection.deleteMany({ isSample: true });
      return {
        mode: "confirmed",
        action: "remove",
        dbName,
        matchedCount: sampleDocs.length,
        deletedCount: result.deletedCount ?? 0,
        items: sampleDocs.map((d) => ({ slug: d.slug, title: d.title })),
      };
    }

    const planned = buildSampleShowRecords();
    const existing = await showsCollection
      .find({ slug: { $in: planned.map((p) => p.slug) } }, { projection: { slug: 1, isSample: 1 } })
      .toArray();
    const conflict = existing.find((doc) => doc.isSample !== true);
    if (conflict) {
      throw new Error(`Refusing to overwrite non-sample show with slug "${conflict.slug}".`);
    }

    if (!confirm) {
      return {
        mode: "dry-run",
        action: "upsert",
        dbName,
        plannedCount: planned.length,
        appliedCount: 0,
        items: planned.map((p) => ({
          slug: p.slug,
          title: p.title,
          gradient: p.gradient,
        })),
      };
    }

    const now = new Date();
    let appliedCount = 0;
    for (const item of planned) {
      await showsCollection.updateOne(
        { slug: item.slug },
        {
          $set: {
            ...item,
            updatedAt: now,
          },
          $setOnInsert: {
            createdAt: now,
          },
        },
        { upsert: true }
      );
      appliedCount += 1;
    }

    return {
      mode: "confirmed",
      action: "upsert",
      dbName,
      plannedCount: planned.length,
      appliedCount,
      items: planned.map((p) => ({
        slug: p.slug,
        title: p.title,
        gradient: p.gradient,
      })),
    };
  } finally {
    if (shouldDisconnect) {
      await mongoose.disconnect();
    }
  }
}

function parseCliArgs(argv) {
  let remove = false;
  let confirm = false;
  let allowProduction = false;

  for (const arg of argv) {
    if (arg === "--remove") remove = true;
    else if (arg === "--confirm") confirm = true;
    else if (arg === "--i-know-this-is-production") allowProduction = true;
  }

  return { remove, confirm, allowProduction };
}

const isEntrypoint =
  process.argv[1] &&
  path.resolve(process.argv[1]) ===
    path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));

if (isEntrypoint) {
  const args = parseCliArgs(process.argv.slice(2));
  runSampleShows(args)
    .then((summary) => {
      console.log(JSON.stringify(summary, null, 2));
      if (summary.mode === "dry-run") {
        console.log("\nDry-run only. Re-run with --confirm to apply changes.");
      }
      process.exit(0);
    })
    .catch((err) => {
      console.error("sample-shows failed:", err instanceof Error ? err.message : String(err));
      process.exit(1);
    });
}
