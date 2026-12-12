#!/usr/bin/env node
/**
 * Purges legacy demo/placeholder Shows, Videos, and placeholder site-setting social defaults
 * not created by a real admin user. NEVER touches Articles, Categories, or Users.
 *
 * Dry-run by default. Pass `--confirm` to execute mutations.
 * Requires DB name ending in `_dev` or `_test` unless `--i-know-this-is-production` is passed.
 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import mongoose from "mongoose";

const PLACEHOLDER_URL_RE = /(@khabarbygenz|dQw4w9WgXcQ|^\/mock\/)/i;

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

function assertFreshBackupExists(dbName) {
  const backupsDir = path.join(process.cwd(), "backups");
  if (!fs.existsSync(backupsDir)) {
    throw new Error('Missing backups/ directory. Run "npm run db:backup" first before --confirm.');
  }
  const entries = fs
    .readdirSync(backupsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => {
      const manifestPath = path.join(backupsDir, d.name, "manifest.json");
      if (!fs.existsSync(manifestPath)) return null;
      const stat = fs.statSync(manifestPath);
      return { name: d.name, mtimeMs: stat.mtimeMs };
    })
    .filter(Boolean);

  if (entries.length === 0) {
    throw new Error(
      'No completed backup found under backups/. Run "npm run db:backup" before --confirm.'
    );
  }

  const maxAgeMs = 24 * 60 * 60 * 1000;
  const freshForDb = entries.find(
    (e) =>
      Date.now() - e.mtimeMs <= maxAgeMs &&
      (!dbName || e.name.toLowerCase().startsWith(dbName.toLowerCase()))
  );
  if (!freshForDb) {
    throw new Error(
      `No backup from the last 24h found for "${dbName}". Run "npm run db:backup" first.`
    );
  }
}

export async function runPurgePlaceholders({
  confirm = false,
  allowProduction = false,
  skipBackupCheck = false,
} = {}) {
  loadEnvIfPresent();
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("MONGODB_URI is required.");
  }

  const dbName = process.env.MONGODB_DB?.trim() || extractDbName(uri);
  if (!dbName || (!dbName.endsWith("_dev") && !dbName.endsWith("_test"))) {
    if (!allowProduction) {
      throw new Error(
        `Refusing to run against database "${dbName || "unknown"}". Use a _dev or _test DB or pass --i-know-this-is-production.`
      );
    }
  }

  if (confirm && !skipBackupCheck) {
    assertFreshBackupExists(dbName);
  }

  await mongoose.connect(uri, { dbName: dbName || undefined, serverSelectionTimeoutMS: 8000 });
  const db = mongoose.connection.db;

  try {
    const showsCol = db.collection("shows");
    const videosCol = db.collection("videos");
    const settingsCol = db.collection("settings");

    const placeholderShowsQuery = {
      $or: [
        { createdBy: null },
        { createdBy: { $exists: false } },
        { coverImage: { $regex: /^\/mock\//i } },
      ],
    };
    const placeholderVideosQuery = {
      $or: [
        { createdBy: null },
        { createdBy: { $exists: false } },
        { youtubeUrl: { $regex: PLACEHOLDER_URL_RE } },
        { thumbnail: { $regex: /^\/mock\//i } },
      ],
    };

    const [showsToRemove, videosToRemove, siteSetting] = await Promise.all([
      showsCol.find(placeholderShowsQuery, { projection: { _id: 1, slug: 1, title: 1 } }).toArray(),
      videosCol
        .find(placeholderVideosQuery, { projection: { _id: 1, slug: 1, title: 1 } })
        .toArray(),
      settingsCol.findOne({ key: "site" }),
    ]);

    const socialUpdate = {};
    const currentSocials = siteSetting?.value?.socialLinks ?? {};
    for (const key of ["youtube", "instagram", "facebook", "x", "linkedin"]) {
      const val = String(currentSocials[key] || "");
      if (val && PLACEHOLDER_URL_RE.test(val)) {
        socialUpdate[`value.socialLinks.${key}`] = "";
      }
    }

    const plan = {
      database: dbName,
      mode: confirm ? "APPLY" : "DRY_RUN",
      showsMatched: showsToRemove.map((s) => `${s.slug} (${s.title})`),
      videosMatched: videosToRemove.map((v) => `${v.slug} (${v.title})`),
      placeholderSettingsKeysCleared: Object.keys(socialUpdate),
      articlesTouched: 0,
    };

    if (!confirm) {
      return plan;
    }

    const showIds = showsToRemove.map((s) => s._id);
    const videoIds = videosToRemove.map((v) => v._id);

    const [deletedShows, deletedVideos] = await Promise.all([
      showIds.length ? showsCol.deleteMany({ _id: { $in: showIds } }) : { deletedCount: 0 },
      videoIds.length ? videosCol.deleteMany({ _id: { $in: videoIds } }) : { deletedCount: 0 },
    ]);

    if (Object.keys(socialUpdate).length > 0) {
      await settingsCol.updateOne({ key: "site" }, { $set: socialUpdate });
    }

    return {
      ...plan,
      deletedShows: deletedShows.deletedCount ?? 0,
      deletedVideos: deletedVideos.deletedCount ?? 0,
    };
  } finally {
    await mongoose.disconnect();
  }
}

const isDirect =
  process.argv[1] &&
  path.resolve(process.argv[1]) ===
    path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));

if (isDirect) {
  const args = new Set(process.argv.slice(2));
  const confirm = args.has("--confirm");
  const allowProduction = args.has("--i-know-this-is-production");
  runPurgePlaceholders({ confirm, allowProduction })
    .then((result) => {
      console.log(JSON.stringify(result, null, 2));
      if (!confirm) {
        console.log(
          '\nDry run complete. Run "npm run db:backup" and then re-run with "--confirm" to apply.'
        );
      }
    })
    .catch((err) => {
      console.error("[purge-placeholders]", err instanceof Error ? err.message : err);
      process.exit(1);
    });
}
