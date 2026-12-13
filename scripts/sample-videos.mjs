#!/usr/bin/env node
/**
 * Safely seeds or removes sample YouTube Originals videos (`isSample: true`) for testing.
 * NEVER touches articles or real admin-created videos (`isSample !== true`).
 *
 * Dry-run by default. Pass `--confirm` to execute writes/deletes.
 * Requires DB name ending in `_dev` or `_test` unless `--i-know-this-is-production` is passed.
 *
 * Usage:
 *   node scripts/sample-videos.mjs --urls "https://youtu.be/...,https://youtube.com/watch?v=..." [--confirm] [--i-know-this-is-production]
 *   node scripts/sample-videos.mjs --remove [--confirm] [--i-know-this-is-production]
 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import mongoose from "mongoose";

const YOUTUBE_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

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

/**
 * Parses a YouTube video ID from watch, youtu.be, shorts, live, embed URLs or a bare 11-char ID.
 */
export function parseYouTubeId(rawInput) {
  const trimmed = String(rawInput ?? "").trim();
  if (!trimmed) return null;
  if (YOUTUBE_ID_PATTERN.test(trimmed)) return trimmed;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") {
      const candidate = parsed.pathname.split("/").filter(Boolean)[0] ?? "";
      return YOUTUBE_ID_PATTERN.test(candidate) ? candidate : null;
    }
    if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
      const vParam = parsed.searchParams.get("v") ?? "";
      if (YOUTUBE_ID_PATTERN.test(vParam)) return vParam;
      const parts = parsed.pathname.split("/").filter(Boolean);
      const markerIdx = parts.findIndex((seg) => ["embed", "shorts", "live"].includes(seg));
      const candidate = markerIdx >= 0 ? (parts[markerIdx + 1] ?? "") : "";
      return YOUTUBE_ID_PATTERN.test(candidate) ? candidate : null;
    }
  } catch {
    return null;
  }

  return null;
}

const DEFAULT_NASA_RSS_URL =
  "https://www.youtube.com/feeds/videos.xml?channel_id=UCLA_DiR1FfKNvjuUpBHmylQ";

function decodeXmlEntities(text) {
  return String(text)
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

async function fetchDefaultNasaFeedVideos(limit = 3) {
  const res = await fetch(DEFAULT_NASA_RSS_URL, {
    headers: { "user-agent": "KhabarByGenZ/1.0 (+https://khabarbygenz.in)" },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch NASA YouTube RSS feed (HTTP ${res.status}).`);
  }
  const xml = await res.text();
  const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/gi)];
  const parsed = [];
  for (const match of entries) {
    const block = match[1] ?? "";
    const idMatch = block.match(/<yt:videoId>([A-Za-z0-9_-]{11})<\/yt:videoId>/i);
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/i);
    if (!idMatch) continue;
    const videoId = idMatch[1];
    const rawTitle = decodeXmlEntities((titleMatch?.[1] ?? "").trim());
    parsed.push({
      videoId,
      url: `https://www.youtube.com/watch?v=${videoId}`,
      title: rawTitle ? `[TEST] ${rawTitle.slice(0, 120)}` : `[TEST] NASA Video ${videoId}`,
    });
    if (parsed.length >= limit) break;
  }
  if (parsed.length === 0) {
    throw new Error("NASA YouTube RSS feed returned zero entries.");
  }
  return parsed;
}

export function buildSampleVideoRecords(urls, titleOverrides = {}) {
  const uniqueIds = [];
  const invalid = [];

  for (const raw of urls) {
    const id = parseYouTubeId(raw);
    if (!id) {
      if (String(raw).trim()) invalid.push(String(raw).trim());
      continue;
    }
    if (!uniqueIds.includes(id)) {
      uniqueIds.push(id);
    }
  }

  if (invalid.length > 0) {
    throw new Error(`Invalid YouTube URL(s) or ID(s): ${invalid.join(", ")}`);
  }

  return uniqueIds.map((videoId, index) => ({
    slug: `sample-video-${videoId.toLowerCase()}`,
    title: titleOverrides[videoId] || `[TEST] Khabar Originals Sample #${index + 1}`,
    titleHi: `[TEST] खबर ओरिजिनल्स सैंपल #${index + 1}`,
    tag: "Originals",
    tagHi: "ओरिजिनल्स",
    youtubeUrl: `https://www.youtube.com/watch?v=${videoId}`,
    thumbnail: `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`,
    durationLabel: "03:00",
    order: 90 + index,
    published: true,
    showOnHomepage: true,
    isSample: true,
  }));
}

export async function runSampleVideos({
  urls = [],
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

  const dbName = extractDbName(uri);
  const safeDevOrTest = /_(dev|test)$/i.test(dbName);
  if (!safeDevOrTest && !allowProduction) {
    throw new Error(
      `Refusing to run on database "${dbName || "unknown"}". Database name must end with _dev or _test unless --i-know-this-is-production is passed.`
    );
  }

  const shouldDisconnect = mongoose.connection.readyState === 0;
  if (shouldDisconnect) {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  }

  try {
    const videosCollection = mongoose.connection.db.collection("videos");

    if (remove) {
      const sampleDocs = await videosCollection
        .find({ isSample: true }, { projection: { _id: 1, slug: 1, title: 1, youtubeUrl: 1 } })
        .toArray();

      if (!confirm) {
        return {
          mode: "dry-run",
          action: "remove",
          dbName,
          matchedCount: sampleDocs.length,
          deletedCount: 0,
          items: sampleDocs.map((d) => ({
            slug: d.slug,
            title: d.title,
            youtubeUrl: d.youtubeUrl,
          })),
        };
      }

      const result = await videosCollection.deleteMany({ isSample: true });
      return {
        mode: "confirmed",
        action: "remove",
        dbName,
        matchedCount: sampleDocs.length,
        deletedCount: result.deletedCount ?? 0,
        items: sampleDocs.map((d) => ({
          slug: d.slug,
          title: d.title,
          youtubeUrl: d.youtubeUrl,
        })),
      };
    }

    let resolvedUrls = Array.isArray(urls) ? urls.filter(Boolean) : [];
    const titleOverrides = {};
    if (resolvedUrls.length === 0) {
      const feedVideos = await fetchDefaultNasaFeedVideos(3);
      resolvedUrls = feedVideos.map((v) => v.url);
      for (const v of feedVideos) {
        titleOverrides[v.videoId] = v.title;
      }
    }

    const planned = buildSampleVideoRecords(resolvedUrls, titleOverrides);
    const existingSamples = await videosCollection
      .find({ slug: { $in: planned.map((p) => p.slug) } }, { projection: { slug: 1, isSample: 1 } })
      .toArray();
    const conflict = existingSamples.find((doc) => doc.isSample !== true);
    if (conflict) {
      throw new Error(`Refusing to overwrite non-sample video with slug "${conflict.slug}".`);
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
          youtubeUrl: p.youtubeUrl,
          thumbnail: p.thumbnail,
        })),
      };
    }

    const now = new Date();
    let appliedCount = 0;
    for (const record of planned) {
      await videosCollection.updateOne(
        { slug: record.slug },
        {
          $set: {
            ...record,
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
        youtubeUrl: p.youtubeUrl,
        thumbnail: p.thumbnail,
      })),
    };
  } finally {
    if (shouldDisconnect) {
      await mongoose.disconnect();
    }
  }
}

function parseCliArgs(argv) {
  let rawUrls = [];
  let remove = false;
  let confirm = false;
  let allowProduction = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--remove") {
      remove = true;
    } else if (arg === "--confirm") {
      confirm = true;
    } else if (arg === "--i-know-this-is-production") {
      allowProduction = true;
    } else if (arg === "--urls") {
      const nextVal = argv[i + 1] ?? "";
      i += 1;
      rawUrls.push(
        ...nextVal
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      );
    } else if (arg.startsWith("--urls=")) {
      rawUrls.push(
        ...arg
          .slice("--urls=".length)
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      );
    }
  }

  return { urls: rawUrls, remove, confirm, allowProduction };
}

const isEntrypoint =
  process.argv[1] &&
  path.resolve(process.argv[1]) ===
    path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));

if (isEntrypoint) {
  const args = parseCliArgs(process.argv.slice(2));
  runSampleVideos(args)
    .then((summary) => {
      console.log(JSON.stringify(summary, null, 2));
      if (summary.mode === "dry-run") {
        console.log("\nDry-run only. Re-run with --confirm to apply changes.");
      }
      process.exit(0);
    })
    .catch((err) => {
      console.error("sample-videos failed:", err instanceof Error ? err.message : String(err));
      process.exit(1);
    });
}
