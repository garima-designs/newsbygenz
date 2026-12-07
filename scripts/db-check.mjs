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

async function main() {
  loadEnvIfPresent();
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    console.error("MONGODB_URI is not set.");
    process.exit(1);
  }

  const explicitDb = process.env.MONGODB_DB?.trim();
  const dbName = explicitDb || extractDbName(uri);
  if (!dbName || (!dbName.endsWith("_dev") && !dbName.endsWith("_test"))) {
    console.error(
      `Refusing db:check on "${dbName || "(unset)"}". DB name must end with _dev or _test.`
    );
    process.exit(1);
  }

  await mongoose.connect(uri, {
    dbName: explicitDb || undefined,
    serverSelectionTimeoutMS: 8000,
    connectTimeoutMS: 10000,
  });

  const db = mongoose.connection.db;
  await db.admin().ping();

  const collections = [
    "users",
    "articles",
    "categories",
    "tags",
    "enquiries",
    "media",
    "shows",
    "videos",
    "likes",
    "auditlogs",
    "settings",
  ];

  const counts = {};
  for (const name of collections) {
    counts[name] = await db.collection(name).countDocuments();
  }

  console.log(`Connected OK -> database "${mongoose.connection.name}"`);
  console.log("Collection counts:", JSON.stringify(counts, null, 2));
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("db:check failed:", err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
