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

function serializeDocs(docs) {
  const ejson = mongoose.mongo?.BSON?.EJSON;
  if (ejson && typeof ejson.stringify === "function") {
    return ejson.stringify(docs, null, 2, { relaxed: false });
  }
  return JSON.stringify(docs, null, 2);
}

async function main() {
  loadEnvIfPresent();
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    console.error("MONGODB_URI is not set. Cannot create database backup.");
    process.exit(1);
  }

  const explicitDb = process.env.MONGODB_DB?.trim();
  await mongoose.connect(uri, {
    dbName: explicitDb || undefined,
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
  });

  const db = mongoose.connection.db;
  const dbName = mongoose.connection.name;
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const outDir = path.join(process.cwd(), "backups", `${dbName}-${stamp}`);
  fs.mkdirSync(outDir, { recursive: true });

  const collections = await db.listCollections().toArray();
  const manifest = {
    database: dbName,
    createdAt: new Date().toISOString(),
    collections: {},
  };

  for (const col of collections) {
    const name = col.name;
    const docs = await db.collection(name).find({}).toArray();
    const outFile = path.join(outDir, `${name}.json`);
    fs.writeFileSync(outFile, serializeDocs(docs), "utf8");
    manifest.collections[name] = docs.length;
  }

  fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2), "utf8");
  console.log(`Backup written to backups/${dbName}-${stamp}/`);
  console.log("Exported counts:", JSON.stringify(manifest.collections, null, 2));

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("db:backup failed:", err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
