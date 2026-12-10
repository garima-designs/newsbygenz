import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import sharp from "sharp";
import { v2 as cloudinary } from "cloudinary";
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

function replaceUrlsInText(text, mapping) {
  if (typeof text !== "string" || !text) return text;
  let updated = text;
  for (const [oldPath, entry] of mapping.entries()) {
    if (updated.includes(oldPath)) {
      updated = updated.split(oldPath).join(entry.url);
    }
  }
  return updated;
}

async function prepareUploadBuffer(buffer, kind) {
  const meta = await sharp(buffer, { animated: true }).metadata();
  let keepPng = false;
  if (meta.hasAlpha) {
    const stats = await sharp(buffer).stats();
    keepPng = Boolean(stats.channels[3] && stats.channels[3].min < 255);
  }

  let pipeline = sharp(buffer).rotate();
  if (kind === "avatar") {
    pipeline = pipeline.resize(400, 400, {
      fit: "cover",
      position: "attention",
      withoutEnlargement: true,
    });
  } else {
    const maxEdge = kind === "cover" ? 1920 : 1600;
    pipeline = pipeline.resize({
      width: maxEdge,
      height: maxEdge,
      fit: "inside",
      withoutEnlargement: true,
    });
  }

  const format = keepPng ? "png" : "webp";
  const outputBuffer = keepPng
    ? await pipeline.png({ compressionLevel: 9, palette: true }).toBuffer()
    : await pipeline.webp({ quality: 80 }).toBuffer();

  const outMeta = await sharp(outputBuffer).metadata();
  return {
    buffer: outputBuffer,
    format,
    mime: keepPng ? "image/png" : "image/webp",
    width: outMeta.width ?? 0,
    height: outMeta.height ?? 0,
  };
}

async function uploadToCloudinary(fileBuffer, relKey, kind, baseFolder) {
  const prepared = await prepareUploadBuffer(fileBuffer, kind);
  const parts = relKey.replace(/^uploads\//, "").split("/");
  const yearMonth = parts.length >= 2 ? `${parts[0]}/${parts[1]}` : "migrated";
  const stem = path
    .basename(relKey, path.extname(relKey))
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .slice(0, 64);

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `${baseFolder}/${yearMonth}`,
        public_id: stem,
        resource_type: "image",
        format: prepared.format,
        type: "upload",
        overwrite: false,
        unique_filename: false,
      },
      (err, res) => {
        if (err || !res?.secure_url) {
          reject(new Error(err?.message || `Cloudinary upload failed for ${relKey}`));
          return;
        }
        resolve({
          url: res.secure_url,
          public_id: res.public_id,
          secure_url: res.secure_url,
          bytes: res.bytes ?? prepared.buffer.length,
          format: res.format || prepared.format,
          width: res.width || prepared.width,
          height: res.height || prepared.height,
        });
      }
    );
    stream.end(prepared.buffer);
  });
}

async function main() {
  loadEnvLocal();
  const isConfirm = process.argv.includes("--confirm");
  const allowProd = process.argv.includes("--i-know-this-is-production");
  const uploadDir = path.join(process.cwd(), "public", "uploads");
  const files = walkFiles(uploadDir).filter(
    (f) => !/-thumb\.webp$/i.test(f) && !/\.avif$/i.test(f)
  );

  if (files.length === 0) {
    console.log("No primary image files found in public/uploads/. Nothing to migrate.");
    process.exit(0);
  }

  const uri = process.env.MONGODB_URI?.trim();
  const dbName = process.env.MONGODB_DB?.trim() || "khabar_genz_dev";
  if (!uri) {
    console.error("ERROR: MONGODB_URI is required to inspect and update database references.");
    process.exit(1);
  }

  const isDevOrTestDb = dbName.endsWith("_dev") || dbName.endsWith("_test");
  if (isConfirm && !isDevOrTestDb && !allowProd) {
    console.error(
      `Refusing to mutate database "${dbName}" without --i-know-this-is-production (name does not end in _dev or _test).`
    );
    process.exit(1);
  }

  const providerArg = (process.env.STORAGE_PROVIDER || process.env.STORAGE_DRIVER || "")
    .trim()
    .toLowerCase();
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const cloudKey = process.env.CLOUDINARY_API_KEY?.trim();
  const cloudSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  const cloudFolder = process.env.CLOUDINARY_FOLDER?.trim() || "khabar-by-genz";
  const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();

  const targetProvider =
    providerArg || (cloudName && cloudKey && cloudSecret ? "cloudinary" : blobToken ? "blob" : "");

  await mongoose.connect(uri, { dbName });
  const db = mongoose.connection.db;

  const [articles, users, categories, mediaDocs, settings] = await Promise.all([
    db.collection("articles").find({}).toArray(),
    db.collection("users").find({}).toArray(),
    db.collection("categories").find({}).toArray(),
    db.collection("media").find({}).toArray(),
    db.collection("settings").find({}).toArray(),
  ]);

  const referencedUrls = new Set();
  const avatarUrls = new Set();
  const coverUrls = new Set();

  for (const a of articles) {
    if (a.heroImage?.src?.startsWith("/uploads/")) {
      referencedUrls.add(a.heroImage.src);
      coverUrls.add(a.heroImage.src);
    }
    if (a.thumbnail?.src?.startsWith("/uploads/")) referencedUrls.add(a.thumbnail.src);
    if (a.seo?.ogImage?.startsWith("/uploads/")) referencedUrls.add(a.seo.ogImage);
  }
  for (const u of users) {
    if (u.avatar?.startsWith("/uploads/")) {
      referencedUrls.add(u.avatar);
      avatarUrls.add(u.avatar);
    }
  }
  for (const c of categories) {
    if (c.coverImage?.startsWith("/uploads/")) {
      referencedUrls.add(c.coverImage);
      coverUrls.add(c.coverImage);
    }
  }
  const settingsBlob = JSON.stringify(settings.map((s) => s.value ?? {}));

  const candidates = files.filter((file) => {
    const relUrl =
      "/" + path.relative(path.join(process.cwd(), "public"), file).replace(/\\/g, "/");
    if (referencedUrls.has(relUrl)) return true;
    if (settingsBlob.includes(relUrl)) return true;
    if (mediaDocs.some((m) => m.url === relUrl)) return true;
    return articles.some(
      (a) =>
        (typeof a.body === "string" && a.body.includes(relUrl)) ||
        (typeof a.bodyHi === "string" && a.bodyHi.includes(relUrl)) ||
        (typeof a.translations?.hi?.body === "string" && a.translations.hi.body.includes(relUrl))
    );
  });

  console.log(
    `Found ${files.length} primary local file(s); ${candidates.length} referenced in MongoDB (${dbName}). Target provider: ${targetProvider || "unconfigured"}.`
  );

  if (!isConfirm) {
    console.log("\nDRY RUN MODE (no uploads or DB writes performed; pass --confirm to apply):");
    for (const file of candidates.slice(0, 30)) {
      const relUrl =
        "/" + path.relative(path.join(process.cwd(), "public"), file).replace(/\\/g, "/");
      const kind = avatarUrls.has(relUrl) ? "avatar" : coverUrls.has(relUrl) ? "cover" : "body";
      console.log(`  would migrate [${kind}]: ${relUrl}`);
    }
    if (candidates.length > 30) {
      console.log(`  ... and ${candidates.length - 30} more.`);
    }
    await mongoose.disconnect();
    process.exit(0);
  }

  if (targetProvider === "cloudinary") {
    if (!cloudName || !cloudKey || !cloudSecret) {
      console.error(
        "ERROR: CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET are required."
      );
      process.exit(1);
    }
    cloudinary.config({
      cloud_name: cloudName,
      api_key: cloudKey,
      api_secret: cloudSecret,
      secure: true,
    });
  } else if (targetProvider === "blob") {
    if (!blobToken) {
      console.error("ERROR: BLOB_READ_WRITE_TOKEN is required for blob migration.");
      process.exit(1);
    }
  } else {
    console.error("ERROR: Set STORAGE_PROVIDER=cloudinary (or blob) with valid credentials.");
    process.exit(1);
  }

  const mapping = new Map();
  const hashCache = new Map();

  for (const file of candidates) {
    const relKey = path.relative(path.join(process.cwd(), "public"), file).replace(/\\/g, "/");
    const relUrl = `/${relKey}`;
    const kind = avatarUrls.has(relUrl) ? "avatar" : coverUrls.has(relUrl) ? "cover" : "body";
    const buffer = fs.readFileSync(file);
    const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");

    if (hashCache.has(`${sha256}:${kind}`)) {
      const reused = hashCache.get(`${sha256}:${kind}`);
      mapping.set(relUrl, { ...reused, hash: sha256 });
      console.log(`Reused SHA-256 ${relUrl} -> ${reused.url}`);
      continue;
    }

    if (targetProvider === "cloudinary") {
      const uploaded = await uploadToCloudinary(buffer, relKey, kind, cloudFolder);
      const entry = { ...uploaded, hash: sha256 };
      mapping.set(relUrl, entry);
      hashCache.set(`${sha256}:${kind}`, entry);
      console.log(`Uploaded to Cloudinary: ${relUrl} -> ${uploaded.url}`);
    } else {
      const prepared = await prepareUploadBuffer(buffer, kind);
      const uploaded = await put(relKey, prepared.buffer, {
        access: "public",
        contentType: prepared.mime,
        addRandomSuffix: false,
        token: blobToken,
      });
      const entry = {
        url: uploaded.url,
        secure_url: uploaded.url,
        public_id: "",
        bytes: prepared.buffer.length,
        format: prepared.format,
        width: prepared.width,
        height: prepared.height,
        hash: sha256,
      };
      mapping.set(relUrl, entry);
      hashCache.set(`${sha256}:${kind}`, entry);
      console.log(`Uploaded to Blob: ${relUrl} -> ${uploaded.url}`);
    }
  }

  let modifiedDocs = 0;

  // 1. Articles
  for (const doc of articles) {
    const patch = {};
    if (doc.heroImage?.src && mapping.has(doc.heroImage.src)) {
      patch["heroImage.src"] = mapping.get(doc.heroImage.src).url;
    }
    if (doc.thumbnail?.src && mapping.has(doc.thumbnail.src)) {
      patch["thumbnail.src"] = mapping.get(doc.thumbnail.src).url;
    }
    if (doc.seo?.ogImage && mapping.has(doc.seo.ogImage)) {
      patch["seo.ogImage"] = mapping.get(doc.seo.ogImage).url;
    }
    if (typeof doc.body === "string") {
      const nextBody = replaceUrlsInText(doc.body, mapping);
      if (nextBody !== doc.body) patch.body = nextBody;
    }
    if (typeof doc.bodyHi === "string") {
      const nextBodyHi = replaceUrlsInText(doc.bodyHi, mapping);
      if (nextBodyHi !== doc.bodyHi) patch.bodyHi = nextBodyHi;
    }
    const hiBody = doc.translations?.hi?.body;
    if (typeof hiBody === "string") {
      const nextHiBody = replaceUrlsInText(hiBody, mapping);
      if (nextHiBody !== hiBody) patch["translations.hi.body"] = nextHiBody;
    }
    if (Object.keys(patch).length > 0) {
      await db.collection("articles").updateOne({ _id: doc._id }, { $set: patch });
      modifiedDocs++;
    }
  }

  // 2. Users (avatars)
  for (const user of users) {
    if (user.avatar && mapping.has(user.avatar)) {
      await db
        .collection("users")
        .updateOne({ _id: user._id }, { $set: { avatar: mapping.get(user.avatar).url } });
      modifiedDocs++;
    }
  }

  // 3. Categories (coverImage)
  for (const cat of categories) {
    if (cat.coverImage && mapping.has(cat.coverImage)) {
      await db
        .collection("categories")
        .updateOne({ _id: cat._id }, { $set: { coverImage: mapping.get(cat.coverImage).url } });
      modifiedDocs++;
    }
  }

  // 4. Media Library records
  for (const media of mediaDocs) {
    if (media.url && mapping.has(media.url)) {
      const entry = mapping.get(media.url);
      await db.collection("media").updateOne(
        { _id: media._id },
        {
          $set: {
            url: entry.url,
            secure_url: entry.secure_url,
            public_id: entry.public_id,
            avifUrl: "",
            thumbUrl: entry.url,
            bytes: entry.bytes,
            size: entry.bytes,
            format: entry.format,
            hash: entry.hash,
          },
        }
      );
      modifiedDocs++;
    }
  }

  // 5. Settings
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

  console.log(
    `\nMigration complete. Uploaded ${mapping.size} path(s), updated ${modifiedDocs} DB document(s). Local files under public/uploads/ were preserved.`
  );
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error("Migration error:", err);
  process.exit(1);
});
