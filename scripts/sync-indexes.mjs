import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";

function loadEnvLocal() {
  for (const file of [".env.local", ".env"]) {
    const envPath = path.join(process.cwd(), file);
    if (!fs.existsSync(envPath)) continue;
    for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const idx = trimmed.indexOf("=");
      if (idx < 0) continue;
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed
        .slice(idx + 1)
        .trim()
        .replace(/^["']|["']$/g, "");
      if (!(key in process.env)) process.env[key] = val;
    }
    break;
  }
}

loadEnvLocal();

const confirm = process.argv.includes("--confirm");

async function main() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    console.error("MONGODB_URI is not set.");
    process.exit(1);
  }
  await mongoose.connect(uri, {
    dbName: process.env.MONGODB_DB?.trim() || undefined,
    family: 4,
    serverSelectionTimeoutMS: 10000,
  });

  const db = mongoose.connection.db;
  console.log(`Connected to ${mongoose.connection.name} (${confirm ? "APPLY" : "DRY RUN"})`);

  const requiredArticleIndexes = [
    { key: { status: 1, publishedAt: -1, _id: -1 }, name: "status_1_publishedAt_-1__id_-1" },
    {
      key: { status: 1, latestOrder: 1, publishedAt: -1 },
      name: "status_1_latestOrder_1_publishedAt_-1",
    },
    {
      key: { status: 1, isFeatured: 1, featuredOrder: 1, publishedAt: -1 },
      name: "status_1_isFeatured_1_featuredOrder_1_publishedAt_-1",
    },
    { key: { status: 1, views: -1, publishedAt: -1 }, name: "status_1_views_-1_publishedAt_-1" },
    {
      key: { category: 1, status: 1, views: -1, publishedAt: -1 },
      name: "category_1_status_1_views_-1_publishedAt_-1",
    },
    { key: { author: 1, status: 1, publishedAt: -1 }, name: "author_1_status_1_publishedAt_-1" },
    {
      key: { author: 1, status: 1, views: -1, publishedAt: -1 },
      name: "author_1_status_1_views_-1_publishedAt_-1",
    },
    { key: { status: 1, tag: 1, publishedAt: -1 }, name: "status_1_tag_1_publishedAt_-1" },
    { key: { tags: 1, status: 1, publishedAt: -1 }, name: "tags_1_status_1_publishedAt_-1" },
  ];

  const existingArticleNames = new Set(
    (await db.collection("articles").indexes()).map((idx) => idx.name)
  );
  const existingTagNames = new Set((await db.collection("tags").indexes()).map((idx) => idx.name));

  const missingArticles = requiredArticleIndexes.filter(
    (idx) => !existingArticleNames.has(idx.name)
  );
  const missingTagNameIdx = !existingTagNames.has("name_1");

  console.log(
    `Missing articles indexes (${missingArticles.length}):`,
    missingArticles.map((i) => i.name)
  );
  console.log(`Missing tags.name_1 index: ${missingTagNameIdx}`);

  if (!confirm) {
    console.log("Dry run complete. Re-run with --confirm to create missing indexes.");
    await mongoose.disconnect();
    return;
  }

  for (const idx of missingArticles) {
    await db.collection("articles").createIndex(idx.key, { name: idx.name, background: true });
    console.log(`Created articles.${idx.name}`);
  }
  if (missingTagNameIdx) {
    await db.collection("tags").createIndex({ name: 1 }, { name: "name_1", background: true });
    console.log("Created tags.name_1");
  }

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("sync-indexes failed:", err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
