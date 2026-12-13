/**
 * Removes duplicate entries from `coAuthors` on Article records (including removing
 * the primary `author` ObjectId if mistakenly duplicated into `coAuthors`).
 * Dry-run by default; requires `--confirm` to persist edits.
 *
 * Usage:
 *   node scripts/dedupe-authors.mjs [--confirm] [--i-know-this-is-production]
 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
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

export async function runDedupeAuthors({ confirm = false, allowProduction = false } = {}) {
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
    const articlesCol = mongoose.connection.db.collection("articles");
    const docs = await articlesCol
      .find(
        { coAuthors: { $exists: true, $ne: [] } },
        { projection: { _id: 1, slug: 1, title: 1, author: 1, coAuthors: 1 } }
      )
      .toArray();

    const affected = [];
    for (const doc of docs) {
      const primaryIdStr = doc.author ? String(doc.author) : "";
      const seen = new Set(primaryIdStr ? [primaryIdStr] : []);
      const rawCoAuthors = Array.isArray(doc.coAuthors) ? doc.coAuthors : [];
      const cleaned = [];

      for (const item of rawCoAuthors) {
        if (!item) continue;
        const idStr = String(item);
        if (seen.has(idStr)) continue;
        seen.add(idStr);
        cleaned.push(item);
      }

      if (cleaned.length !== rawCoAuthors.length) {
        affected.push({
          _id: doc._id,
          slug: doc.slug,
          title: doc.title,
          beforeCount: rawCoAuthors.length,
          afterCount: cleaned.length,
          cleaned,
        });
      }
    }

    if (!confirm) {
      return {
        mode: "dry-run",
        dbName,
        scannedCount: docs.length,
        affectedCount: affected.length,
        affected: affected.map((a) => ({
          slug: a.slug,
          title: a.title,
          beforeCount: a.beforeCount,
          afterCount: a.afterCount,
        })),
      };
    }

    for (const item of affected) {
      await articlesCol.updateOne({ _id: item._id }, { $set: { coAuthors: item.cleaned } });
    }

    return {
      mode: "confirmed",
      dbName,
      scannedCount: docs.length,
      updatedCount: affected.length,
      affected: affected.map((a) => ({
        slug: a.slug,
        title: a.title,
        beforeCount: a.beforeCount,
        afterCount: a.afterCount,
      })),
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
  runDedupeAuthors({ confirm, allowProduction })
    .then((summary) => {
      console.log(JSON.stringify(summary, null, 2));
      if (summary.mode === "dry-run") {
        console.log("\nDry-run only. Re-run with --confirm to apply changes.");
      }
      process.exit(0);
    })
    .catch((err) => {
      console.error("dedupe-authors failed:", err instanceof Error ? err.message : String(err));
      process.exit(1);
    });
}
