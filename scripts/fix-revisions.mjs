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

async function run() {
  loadEnvIfPresent();
  const confirm = process.argv.includes("--confirm");
  const allowProd = process.argv.includes("--i-know-this-is-production");
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    console.error("MONGODB_URI is not configured.");
    process.exit(1);
  }

  const dbName = extractDbName(uri);
  const isSafe = dbName.endsWith("_dev") || dbName.endsWith("_test");
  if (!isSafe && !allowProd) {
    console.error(
      `Refusing to run fix-revisions on database "${dbName || "unknown"}". Pass --i-know-this-is-production if intentional.`
    );
    process.exit(1);
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  const db = mongoose.connection.db;
  const revCol = db.collection("articlerevisions");
  const artCol = db.collection("articles");

  const allRevs = await revCol.find({}).sort({ articleId: 1, createdAt: 1, _id: 1 }).toArray();

  /** @type {Map<string, any[]>} */
  const byArticle = new Map();
  for (const rev of allRevs) {
    const key = String(rev.articleId);
    if (!byArticle.has(key)) byArticle.set(key, []);
    byArticle.get(key).push(rev);
  }

  let nullOrMissingCount = 0;
  let duplicateVersionCount = 0;
  let updatedRevisions = 0;
  let updatedArticles = 0;
  const duplicateReports = [];

  for (const [articleIdStr, docs] of byArticle.entries()) {
    const seenValidVersions = new Set();
    let maxValid = 0;
    for (const d of docs) {
      if (typeof d.version === "number" && Number.isInteger(d.version) && d.version >= 1) {
        if (d.version > maxValid) maxValid = d.version;
      }
    }

    let nextVer = maxValid;
    for (const doc of docs) {
      const hasValidInt =
        typeof doc.version === "number" && Number.isInteger(doc.version) && doc.version >= 1;
      const isDuplicate = hasValidInt && seenValidVersions.has(doc.version);

      if (!hasValidInt) {
        nullOrMissingCount += 1;
        nextVer += 1;
        if (confirm) {
          await revCol.updateOne({ _id: doc._id }, { $set: { version: nextVer } });
          updatedRevisions += 1;
        }
      } else if (isDuplicate) {
        duplicateVersionCount += 1;
        duplicateReports.push({
          articleId: articleIdStr,
          revisionId: String(doc._id),
          duplicateVersion: doc.version,
        });
        nextVer += 1;
        if (confirm) {
          await revCol.updateOne({ _id: doc._id }, { $set: { version: nextVer } });
          updatedRevisions += 1;
        }
      } else {
        seenValidVersions.add(doc.version);
      }
    }

    if (confirm && nextVer > 0 && mongoose.Types.ObjectId.isValid(articleIdStr)) {
      const res = await artCol.updateOne(
        { _id: new mongoose.Types.ObjectId(articleIdStr) },
        { $max: { revisionCounter: nextVer } }
      );
      if (res.modifiedCount > 0) updatedArticles += 1;
    }
  }

  let indexStatus = "skipped (dry-run)";
  if (confirm) {
    // Drop non-unique or conflicting version index only if mismatched, then ensure unique articleId_1_version_-1
    const existingIndexes = await revCol.indexes();
    const conflicting = existingIndexes.find(
      (idx) => idx.name === "articleId_1_version_-1" && !idx.unique
    );
    if (conflicting) {
      await revCol.dropIndex("articleId_1_version_-1");
    }
    await revCol.createIndex(
      { articleId: 1, version: -1 },
      { unique: true, name: "articleId_1_version_-1" }
    );
    await revCol.createIndex({ articleId: 1, createdAt: -1 });
    indexStatus = "synced";
  }

  console.log(
    JSON.stringify(
      {
        mode: confirm ? "confirm" : "dry-run",
        database: dbName,
        totalRevisionsScanned: allRevs.length,
        articlesScanned: byArticle.size,
        nullOrMissingVersions: nullOrMissingCount,
        duplicateVersionsFound: duplicateVersionCount,
        duplicateReports,
        revisionsUpdated: updatedRevisions,
        articlesCounterUpdated: updatedArticles,
        deletedRevisions: 0,
        indexStatus,
      },
      null,
      2
    )
  );

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
