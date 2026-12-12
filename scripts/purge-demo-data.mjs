import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";

const CANONICAL_CATEGORIES = new Set([
  "politiq",
  "social-samaaj",
  "private-patrachaar",
  "desi-archive",
  "entertainment-zila",
  "genz-awaaz",
  "geo-tea",
]);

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

function collectHtmlImageUrls(html = "") {
  const urls = [];
  const rx = /<img[^>]+src=["']([^"']+)["']/gi;
  let m;
  while ((m = rx.exec(String(html))) !== null) {
    if (m[1]) urls.push(m[1]);
  }
  return urls;
}

async function main() {
  loadEnvIfPresent();
  const args = new Set(process.argv.slice(2));
  const isConfirm = args.has("--confirm");
  const allowProd = args.has("--i-know-this-is-production");
  const allowZeroHasina = args.has("--allow-empty-articles");

  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    console.error("MONGODB_URI is not set.");
    process.exit(1);
  }

  const explicitDb = process.env.MONGODB_DB?.trim();
  const targetDbName = explicitDb || extractDbName(uri);
  const isDevOrTest = targetDbName.endsWith("_dev") || targetDbName.endsWith("_test");

  if (!targetDbName) {
    console.error("Could not determine target database name cleanly.");
    process.exit(1);
  }

  if (!isDevOrTest && !allowProd) {
    console.error(
      `REFUSING to run on "${targetDbName}". Database name does not end with _dev or _test. Re-run with --i-know-this-is-production if intentional.`
    );
    process.exit(1);
  }

  await mongoose.connect(uri, {
    dbName: explicitDb || undefined,
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
  });

  const db = mongoose.connection.db;
  const dbName = mongoose.connection.name;
  console.log(
    `Connected to database "${dbName}" (${isConfirm ? "LIVE PURGE MODE" : "DRY-RUN MODE — no changes will be written"})`
  );

  // 1. Identify Hasina article to preserve
  const hasinaArticles = await db
    .collection("articles")
    .find({
      $or: [
        { slug: { $regex: /hasina/i } },
        { title: { $regex: /hasina.*bangladesh|hasina.*risk death/i } },
        { title: { $regex: /hasina/i } },
      ],
    })
    .toArray();

  if (hasinaArticles.length === 0 && !allowZeroHasina) {
    console.error(
      'No article matching "Hasina ... Bangladesh" found in database. Refusing purge so you do not wipe real content accidentally. Pass --allow-empty-articles only if you truly want 0 articles kept.'
    );
    await mongoose.disconnect();
    process.exit(1);
  }

  const keptArticle = hasinaArticles[0] || null;
  const keptArticleIds = keptArticle ? [keptArticle._id] : [];

  // 2. Super admin user(s) + author referenced by Hasina article
  const superAdmins = await db.collection("users").find({ role: "super_admin" }).toArray();
  const keptUserIdStrs = new Set(superAdmins.map((u) => u._id.toString()));
  if (keptArticle?.author) {
    keptUserIdStrs.add(keptArticle.author.toString());
  }
  const keptUserObjectIds = Array.from(keptUserIdStrs).map((id) => new mongoose.Types.ObjectId(id));
  const keptUsers = await db
    .collection("users")
    .find({ _id: { $in: keptUserObjectIds } })
    .toArray();

  // 3. Tags referenced by Hasina article
  const keptTagNames = new Set();
  if (keptArticle?.tag) keptTagNames.add(String(keptArticle.tag).trim().toLowerCase());
  if (Array.isArray(keptArticle?.tags)) {
    for (const t of keptArticle.tags) {
      if (t) keptTagNames.add(String(t).trim().toLowerCase());
    }
  }
  const allTags = await db.collection("tags").find({}).toArray();
  const keptTagIds = allTags
    .filter((t) =>
      keptTagNames.has(
        String(t.name || "")
          .trim()
          .toLowerCase()
      )
    )
    .map((t) => t._id);

  // 4. Media URLs referenced by kept article, kept users, settings
  const referencedUrls = new Set();
  if (keptArticle) {
    for (const u of [
      keptArticle.heroImage?.src,
      keptArticle.thumbnail?.src,
      keptArticle.seo?.ogImage,
      ...collectHtmlImageUrls(keptArticle.body),
      ...collectHtmlImageUrls(keptArticle.bodyHi),
    ]) {
      if (typeof u === "string" && u.trim()) referencedUrls.add(u.trim());
    }
  }
  for (const u of keptUsers) {
    if (u.avatar) referencedUrls.add(String(u.avatar).trim());
  }
  const settingsDocs = await db.collection("settings").find({}).toArray();
  for (const s of settingsDocs) {
    const val = s.value || {};
    for (const candidate of [
      val.logoLightUrl,
      val.logoDarkUrl,
      val.faviconUrl,
      val.defaultSeo?.ogImage,
    ]) {
      if (typeof candidate === "string" && candidate.trim()) referencedUrls.add(candidate.trim());
    }
  }

  const allMedia = await db.collection("media").find({}).toArray();
  const keptMediaIds = [];
  const deletedMediaDocs = [];
  for (const m of allMedia) {
    const isDemoMock = String(m.url || "").startsWith("/mock/");
    if (!isDemoMock && referencedUrls.has(String(m.url || "").trim())) {
      keptMediaIds.push(m._id);
    } else {
      deletedMediaDocs.push(m);
    }
  }

  // Counts to delete
  const deleteCounts = {
    articles: await db.collection("articles").countDocuments({ _id: { $nin: keptArticleIds } }),
    shows: await db.collection("shows").countDocuments({}),
    videos: await db.collection("videos").countDocuments({}),
    enquiries: await db.collection("enquiries").countDocuments({}),
    categoriesExtra: await db
      .collection("categories")
      .countDocuments({ slug: { $nin: Array.from(CANONICAL_CATEGORIES) } }),
    users: await db.collection("users").countDocuments({ _id: { $nin: keptUserObjectIds } }),
    tags: await db.collection("tags").countDocuments({ _id: { $nin: keptTagIds } }),
    media: deletedMediaDocs.length,
    likes: await db.collection("likes").countDocuments({ articleId: { $nin: keptArticleIds } }),
    viewlogs: await db
      .collection("viewlogs")
      .countDocuments({ articleId: { $nin: keptArticleIds } }),
    auditlogs: await db.collection("auditlogs").countDocuments({
      $or: [
        { summary: { $regex: /seed|demo/i } },
        {
          targetType: { $in: ["article", "show", "video", "enquiry"] },
          targetId: { $nin: keptArticleIds.map((id) => id.toString()) },
        },
      ],
    }),
  };

  console.log("\n=== KEEP SUMMARY ===");
  console.log(
    "Kept Article:",
    keptArticle ? `"${keptArticle.title}" (${keptArticle.slug})` : "NONE"
  );
  console.log("Kept Users:", keptUsers.map((u) => `${u.email} [${u.role}]`).join(", ") || "NONE");
  console.log("Kept Canonical Categories:", CANONICAL_CATEGORIES.size);
  console.log("Kept Referenced Tags:", keptTagIds.length);
  console.log("Kept Referenced Media Records:", keptMediaIds.length);

  console.log("\n=== DELETE SUMMARY ===");
  console.log(JSON.stringify(deleteCounts, null, 2));

  if (!isConfirm) {
    console.log(
      "\n[DRY RUN] Zero changes made. Re-run with --confirm (and --i-know-this-is-production if targeting production) to apply."
    );
    await mongoose.disconnect();
    return;
  }

  console.log("\nExecuting purge...");
  await db.collection("articles").deleteMany({ _id: { $nin: keptArticleIds } });
  await db.collection("shows").deleteMany({});
  await db.collection("videos").deleteMany({});
  await db.collection("enquiries").deleteMany({});
  await db
    .collection("categories")
    .deleteMany({ slug: { $nin: Array.from(CANONICAL_CATEGORIES) } });
  await db.collection("users").deleteMany({ _id: { $nin: keptUserObjectIds } });
  await db.collection("tags").deleteMany({ _id: { $nin: keptTagIds } });
  await db.collection("likes").deleteMany({ articleId: { $nin: keptArticleIds } });
  await db.collection("viewlogs").deleteMany({ articleId: { $nin: keptArticleIds } });
  await db.collection("auditlogs").deleteMany({
    $or: [
      { summary: { $regex: /seed|demo/i } },
      {
        targetType: { $in: ["article", "show", "video", "enquiry"] },
        targetId: { $nin: keptArticleIds.map((id) => id.toString()) },
      },
    ],
  });

  if (deletedMediaDocs.length > 0) {
    await db.collection("media").deleteMany({ _id: { $in: deletedMediaDocs.map((m) => m._id) } });
    // Clean any unreferenced local upload files on disk
    for (const m of deletedMediaDocs) {
      const url = String(m.url || "");
      if (url.startsWith("/uploads/")) {
        const stem = path.join(process.cwd(), "public", url).replace(/\.webp$/, "");
        for (const f of [`${stem}.webp`, `${stem}.avif`, `${stem}-thumb.webp`]) {
          try {
            if (fs.existsSync(f)) fs.unlinkSync(f);
          } catch {
            // ignore missing derivative
          }
        }
      }
    }
  }

  // Sanitize any remaining /mock/ default paths on kept categories/users/homepage pins
  await db
    .collection("categories")
    .updateMany(
      { coverImage: { $regex: /^\/mock\// } },
      { $set: { coverImage: "/brand/logo-app-icon.png" } }
    );
  await db
    .collection("users")
    .updateMany(
      { avatar: { $regex: /^\/mock\// } },
      { $set: { avatar: "/brand/logo-app-icon.png" } }
    );

  const homepageDoc = await db.collection("settings").findOne({ key: "homepage" });
  if (homepageDoc?.value) {
    const keptIdStr = keptArticle ? keptArticle._id.toString() : null;
    const pinned = Array.isArray(homepageDoc.value.pinnedArticleIds)
      ? homepageDoc.value.pinnedArticleIds.filter((id) => keptIdStr && String(id) === keptIdStr)
      : [];
    const trending = Array.isArray(homepageDoc.value.manualTrendingIds)
      ? homepageDoc.value.manualTrendingIds.filter((id) => keptIdStr && String(id) === keptIdStr)
      : [];
    await db.collection("settings").updateOne(
      { key: "homepage" },
      {
        $set: {
          "value.pinnedArticleIds": pinned,
          "value.manualTrendingIds": trending,
        },
      }
    );
  }

  console.log(
    "Purge complete. Only Hasina article, super_admin, 7 categories, settings, and referenced assets remain."
  );
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("db:purge-demo failed:", err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
