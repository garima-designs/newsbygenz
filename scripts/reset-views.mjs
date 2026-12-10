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

function readSlugArg() {
  const idx = process.argv.indexOf("--slug");
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1].trim().toLowerCase();
  }
  const eqArg = process.argv.find((a) => a.startsWith("--slug="));
  return eqArg ? eqArg.slice("--slug=".length).trim().toLowerCase() : "";
}

async function run() {
  loadEnvIfPresent();
  const confirm = process.argv.includes("--confirm");
  const allowProd = process.argv.includes("--i-know-this-is-production");
  const slug = readSlugArg();
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    console.error("MONGODB_URI is not configured.");
    process.exit(1);
  }

  const dbName = extractDbName(uri);
  const isSafe = dbName.endsWith("_dev") || dbName.endsWith("_test");
  if (!isSafe && !allowProd) {
    console.error(
      `Refusing to run reset-views on database "${dbName || "unknown"}". Pass --i-know-this-is-production if intentional.`
    );
    process.exit(1);
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  const db = mongoose.connection.db;
  const artCol = db.collection("articles");
  const viewLogCol = db.collection("viewlogs");

  const filter = slug ? { slug } : {};
  const matching = await artCol.find(filter).project({ _id: 1, slug: 1, views: 1 }).toArray();
  const nonZero = matching.filter((a) => Number(a.views ?? 0) > 0);
  const articleIds = matching.map((a) => a._id);
  const viewLogFilter = slug ? { articleId: { $in: articleIds } } : {};
  const viewLogsCount = await viewLogCol.countDocuments(viewLogFilter);

  let updatedArticles = 0;
  let clearedViewLogs = 0;
  if (confirm && matching.length > 0) {
    const res = await artCol.updateMany(filter, { $set: { views: 0 } });
    updatedArticles = res.modifiedCount;
    const delRes = await viewLogCol.deleteMany(viewLogFilter);
    clearedViewLogs = delRes.deletedCount;
  }

  console.log(
    JSON.stringify(
      {
        mode: confirm ? "confirm" : "dry-run",
        database: dbName,
        targetSlug: slug || "ALL",
        matchingArticles: matching.length,
        articlesWithNonZeroViews: nonZero.length,
        viewLogsMatched: viewLogsCount,
        articlesResetToZero: updatedArticles,
        viewLogsCleared: clearedViewLogs,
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
