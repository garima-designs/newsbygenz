import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import { put } from "@vercel/blob";

function loadEnvLocal() {
  for (const name of [".env.local", ".env"]) {
    const filePath = path.join(process.cwd(), name);
    if (!fs.existsSync(filePath)) continue;
    const raw = fs.readFileSync(filePath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed
        .slice(eq + 1)
        .trim()
        .replace(/^["']|["']$/g, "");
      if (!(key in process.env) && val !== "") {
        process.env[key] = val;
      }
    }
  }
}

function walkFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (entry.isFile() && /\.(webp|avif|jpe?g|png|gif)$/i.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

function getMime(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".webp") return "image/webp";
  if (ext === ".avif") return "image/avif";
  if (ext === ".png") return "image/png";
  if (ext === ".gif") return "image/gif";
  return "image/jpeg";
}

function replaceUrlsInText(text, mapping) {
  if (typeof text !== "string" || !text) return text;
  let updated = text;
  for (const [oldPath, newUrl] of mapping.entries()) {
    if (updated.includes(oldPath)) {
      updated = updated.split(oldPath).join(newUrl);
    }
  }
  return updated;
}

async function main() {
  loadEnvLocal();
  const isConfirm = process.argv.includes("--confirm");
  const uploadDir = path.join(process.cwd(), "public", "uploads");
  const files = walkFiles(uploadDir);

  if (files.length === 0) {
    console.log("No files found in public/uploads/. Nothing to migrate.");
    process.exit(0);
  }

  console.log(`Found ${files.length} file(s) under public/uploads/.`);

  const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  const uri = process.env.MONGODB_URI?.trim();
  const dbName = process.env.MONGODB_DB?.trim() || "khabar_genz_dev";

  if (!isConfirm) {
    console.log("\nDRY RUN MODE (pass --confirm to upload and rewrite DB URLs):");
    for (const file of files.slice(0, 20)) {
      const rel = "/" + path.relative(path.join(process.cwd(), "public"), file).replace(/\\/g, "/");
      console.log(`  would upload: ${rel}`);
    }
    if (files.length > 20) console.log(`  ... and ${files.length - 20} more.`);
    process.exit(0);
  }

  if (!blobToken) {
    console.error("ERROR: BLOB_READ_WRITE_TOKEN is required to migrate uploads to Vercel Blob.");
    process.exit(1);
  }
  if (!uri) {
    console.error("ERROR: MONGODB_URI is required to update database references.");
    process.exit(1);
  }

  const mapping = new Map();
  for (const file of files) {
    const relKey = path.relative(path.join(process.cwd(), "public"), file).replace(/\\/g, "/");
    const relUrl = `/${relKey}`;
    const buffer = fs.readFileSync(file);
    const uploaded = await put(relKey, buffer, {
      access: "public",
      contentType: getMime(file),
      addRandomSuffix: false,
      token: blobToken,
    });
    mapping.set(relUrl, uploaded.url);
    console.log(`Uploaded ${relUrl} -> ${uploaded.url}`);
  }

  await mongoose.connect(uri, { dbName });
  const db = mongoose.connection.db;

  let modifiedDocs = 0;

  // 1. Articles
  const articles = await db.collection("articles").find({}).toArray();
  for (const doc of articles) {
    const patch = {};
    if (doc.heroImage?.src && mapping.has(doc.heroImage.src)) {
      patch["heroImage.src"] = mapping.get(doc.heroImage.src);
    }
    if (doc.thumbnail?.src && mapping.has(doc.thumbnail.src)) {
      patch["thumbnail.src"] = mapping.get(doc.thumbnail.src);
    }
    if (doc.seo?.ogImage && mapping.has(doc.seo.ogImage)) {
      patch["seo.ogImage"] = mapping.get(doc.seo.ogImage);
    }
    if (typeof doc.body === "string") {
      const nextBody = replaceUrlsInText(doc.body, mapping);
      if (nextBody !== doc.body) patch.body = nextBody;
    }
    if (typeof doc.bodyHi === "string") {
      const nextBodyHi = replaceUrlsInText(doc.bodyHi, mapping);
      if (nextBodyHi !== doc.bodyHi) patch.bodyHi = nextBodyHi;
    }
    if (Object.keys(patch).length > 0) {
      await db.collection("articles").updateOne({ _id: doc._id }, { $set: patch });
      modifiedDocs++;
    }
  }

  // 2. Users (avatars)
  const users = await db.collection("users").find({}).toArray();
  for (const user of users) {
    if (user.avatar && mapping.has(user.avatar)) {
      await db
        .collection("users")
        .updateOne({ _id: user._id }, { $set: { avatar: mapping.get(user.avatar) } });
      modifiedDocs++;
    }
  }

  // 3. Categories (coverImage)
  const cats = await db.collection("categories").find({}).toArray();
  for (const cat of cats) {
    if (cat.coverImage && mapping.has(cat.coverImage)) {
      await db
        .collection("categories")
        .updateOne({ _id: cat._id }, { $set: { coverImage: mapping.get(cat.coverImage) } });
      modifiedDocs++;
    }
  }

  // 4. Media Library records
  const mediaDocs = await db.collection("media").find({}).toArray();
  for (const media of mediaDocs) {
    const patch = {};
    if (media.url && mapping.has(media.url)) patch.url = mapping.get(media.url);
    if (media.avifUrl && mapping.has(media.avifUrl)) patch.avifUrl = mapping.get(media.avifUrl);
    if (media.thumbUrl && mapping.has(media.thumbUrl)) patch.thumbUrl = mapping.get(media.thumbUrl);
    if (Object.keys(patch).length > 0) {
      await db.collection("media").updateOne({ _id: media._id }, { $set: patch });
      modifiedDocs++;
    }
  }

  // 5. Settings
  const settings = await db.collection("settings").find({}).toArray();
  for (const setting of settings) {
    const serialized = JSON.stringify(setting.value ?? {});
    const replaced = replaceUrlsInText(serialized, mapping);
    if (replaced !== serialized) {
      await db
        .collection("settings")
        .updateOne({ _id: setting._id }, { $set: { value: JSON.parse(replaced) } });
      modifiedDocs++;
    }
  }

  console.log(`\nMigration complete. Updated ${modifiedDocs} database document(s).`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error("Migration error:", err);
  process.exit(1);
});
