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

function assertFreshBackupExists(dbName) {
  const backupsDir = path.join(process.cwd(), "backups");
  if (!fs.existsSync(backupsDir)) {
    throw new Error(
      `No backups directory found. Run "npm run db:backup" first before running db:sync-categories --confirm.`
    );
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
      `No completed backup found under backups/. Run "npm run db:backup" first before applying changes.`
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
      `No recent backup (<24h) found for database "${dbName}". Please run "npm run db:backup" first.`
    );
  }
}

const OFFICIAL_CATEGORIES = [
  {
    order: 1,
    slug: "politiq",
    label: "PolitiQ",
    description: "Politics, policy, governance, and civic accountability simplified for Gen Z.",
    color: "#0d44dc",
    subTags: ["Governance", "Parliament", "Diplomacy", "Elections", "Legal", "Policy"],
    matchSlugs: ["politiq", "politics"],
    matchNames: ["politiq", "politicq", "politics"],
    legacySlugs: ["politics"],
  },
  {
    order: 2,
    slug: "social-samaaj",
    label: "Social Samaaj",
    description: "Society, communities, public issues, education, and human stories across India.",
    color: "#e6242d",
    subTags: ["Civic Life", "Education", "People", "Mental Health", "Culture", "Society"],
    matchSlugs: ["social-samaaj", "social-samaj"],
    matchNames: ["social samaaj", "social samaj"],
    legacySlugs: ["social-samaj"],
  },
  {
    order: 3,
    slug: "private-patrachaar",
    label: "Private Patrachaar",
    description: "Sharp letters, unfiltered essays, youth opinions, and personal dispatches.",
    color: "#0d44dc",
    subTags: ["Letters", "Opinions", "Essays", "Perspectives", "Debate"],
    matchSlugs: ["private-patrachaar", "private-patrachar"],
    matchNames: ["private patrachaar", "private patrachar"],
    legacySlugs: ["private-patrachar"],
  },
  {
    order: 4,
    slug: "desi-archive",
    label: "Desi Archive",
    description: "Heritage, history, architecture, crafts, and cultural roots revisited.",
    color: "#0d44dc",
    subTags: ["Heritage", "History", "Architecture", "Traditions", "Archive"],
    matchSlugs: ["desi-archive", "the-desi-archive", "virasaat"],
    matchNames: ["desi archive", "the desi archive", "virasaat"],
    legacySlugs: ["the-desi-archive", "virasaat"],
  },
  {
    order: 5,
    slug: "entertainment-zila",
    label: "Entertainment Zila",
    description: "Cinema, music, OTT releases, pop culture, and digital creator spotlights.",
    color: "#e6242d",
    subTags: ["Cinema", "Music", "OTT", "Pop Culture", "Creators"],
    matchSlugs: ["entertainment-zila", "zila-entertainment"],
    matchNames: ["entertainment zila", "zila entertainment"],
    legacySlugs: ["zila-entertainment"],
  },
  {
    order: 6,
    slug: "genz-awaaz",
    label: "GenZ Awaaz",
    description: "Campus voices, youth movements, trends, lifestyle, and unfiltered perspectives.",
    color: "#0d44dc",
    subTags: ["Campus", "Voices", "Trends", "Lifestyle", "Career", "Gaming"],
    matchSlugs: ["genz-awaaz", "gen-z-awaaz"],
    matchNames: ["genz awaaz", "gen z awaaz"],
    legacySlugs: ["gen-z-awaaz"],
  },
  {
    order: 7,
    slug: "geo-tea",
    label: "Geo Tea",
    description: "Global affairs, geopolitics, diplomacy, and world stories that hit home.",
    color: "#e6242d",
    subTags: ["World", "Diplomacy", "Geopolitics", "Global Youth", "Explainers"],
    matchSlugs: ["geo-tea", "geotea"],
    matchNames: ["geo tea", "geotea"],
    legacySlugs: ["geotea"],
  },
];

async function main() {
  loadEnvIfPresent();
  const args = new Set(process.argv.slice(2));
  const isConfirm = args.has("--confirm");
  const allowProd = args.has("--i-know-this-is-production");

  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    console.error("MONGODB_URI is not set.");
    process.exit(1);
  }

  const explicitDb = process.env.MONGODB_DB?.trim();
  const targetDbName = explicitDb || extractDbName(uri);
  const isDevOrTest = targetDbName.endsWith("_dev") || targetDbName.endsWith("_test");

  if (!targetDbName) {
    console.error("Could not determine target database name.");
    process.exit(1);
  }

  if (!isDevOrTest && !allowProd) {
    console.error(
      `REFUSING to run on "${targetDbName}". Database name does not end with _dev or _test. Re-run with --i-know-this-is-production if intentional.`
    );
    process.exit(1);
  }

  if (isConfirm) {
    assertFreshBackupExists(targetDbName);
  }

  await mongoose.connect(uri, {
    dbName: explicitDb || undefined,
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
  });

  const db = mongoose.connection.db;
  const dbName = mongoose.connection.name;
  console.log(
    `Connected to "${dbName}" (${isConfirm ? "CONFIRM MODE — applying changes" : "DRY-RUN MODE — no database writes"})`
  );

  const existingCats = await db.collection("categories").find({}).sort({ order: 1 }).toArray();
  const articleCountsAgg = await db
    .collection("articles")
    .aggregate([{ $group: { _id: "$category", count: { $sum: 1 } } }])
    .toArray();
  const articleCountBySlug = new Map(
    articleCountsAgg.map((r) => [String(r._id || ""), Number(r.count || 0)])
  );

  const claimedIds = new Set();
  const officialActions = [];
  const now = new Date();

  for (const spec of OFFICIAL_CATEGORIES) {
    const matched =
      existingCats.find(
        (c) =>
          !claimedIds.has(String(c._id)) &&
          spec.matchSlugs.includes(String(c.slug || "").toLowerCase())
      ) ??
      existingCats.find(
        (c) =>
          !claimedIds.has(String(c._id)) &&
          spec.matchNames.includes(
            String(c.label || "")
              .trim()
              .toLowerCase()
          )
      );

    if (matched) {
      claimedIds.add(String(matched._id));
      const oldSlug = String(matched.slug);
      const slugChanged = oldSlug !== spec.slug;
      const mergedLegacy = Array.from(
        new Set([
          ...(Array.isArray(matched.legacySlugs) ? matched.legacySlugs : []),
          ...spec.legacySlugs,
          ...(slugChanged ? [oldSlug] : []),
        ])
      ).filter((s) => s && s !== spec.slug);

      const relinkCount = slugChanged ? (articleCountBySlug.get(oldSlug) ?? 0) : 0;

      if (isConfirm) {
        await db.collection("categories").updateOne(
          { _id: matched._id },
          {
            $set: {
              slug: spec.slug,
              label: spec.label,
              // Leave Hindi label as-is (empty stays empty)
              description: matched.description || spec.description,
              color: matched.color || spec.color,
              showInNav: true,
              showOnHomepage: true,
              status: "active",
              order: spec.order,
              legacySlugs: mergedLegacy,
              subTags:
                Array.isArray(matched.subTags) && matched.subTags.length > 0
                  ? matched.subTags
                  : spec.subTags,
              updatedAt: now,
            },
          }
        );
        if (slugChanged && relinkCount > 0) {
          await db
            .collection("articles")
            .updateMany({ category: oldSlug }, { $set: { category: spec.slug } });
        }
      }

      officialActions.push({
        order: spec.order,
        action: slugChanged ? `RENAME (${oldSlug} -> ${spec.slug})` : "UPDATE",
        name: spec.label,
        slug: spec.slug,
        _id: String(matched._id),
        articlesRelinked: relinkCount,
      });
    } else {
      if (isConfirm) {
        await db.collection("categories").insertOne({
          slug: spec.slug,
          label: spec.label,
          labelHi: "",
          description: spec.description,
          descriptionHi: "",
          coverImage: "/brand/logo-app-icon.png",
          color: spec.color,
          showInNav: true,
          showOnHomepage: true,
          legacySlugs: spec.legacySlugs,
          status: "active",
          order: spec.order,
          subTags: spec.subTags,
          createdAt: now,
          updatedAt: now,
        });
      }

      officialActions.push({
        order: spec.order,
        action: "CREATE",
        name: spec.label,
        slug: spec.slug,
        _id: "(new)",
        articlesRelinked: 0,
      });
    }
  }

  console.log("\n=== 7 Official Categories ===");
  console.table(officialActions);

  const otherCategories = [];
  for (const cat of existingCats) {
    if (claimedIds.has(String(cat._id))) continue;
    const slug = String(cat.slug);
    const articleCount = articleCountBySlug.get(slug) ?? 0;

    if (isConfirm) {
      await db
        .collection("categories")
        .updateOne({ _id: cat._id }, { $set: { showInNav: false, updatedAt: now } });
    }

    otherCategories.push({
      name: String(cat.label || slug),
      slug,
      articleCount,
      showInNavigation: false,
    });
  }

  console.log("\n=== Other Existing Categories (Preserved; showInNavigation=false) ===");
  if (otherCategories.length === 0) {
    console.log("(none)");
  } else {
    console.table(otherCategories);
  }

  if (!isConfirm) {
    console.log(
      '\nDry-run complete. Run "npm run db:backup" and then re-run with "--confirm" to apply.'
    );
  } else {
    console.log("\nCategory sync applied successfully.");
  }

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("db:sync-categories failed:", err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
