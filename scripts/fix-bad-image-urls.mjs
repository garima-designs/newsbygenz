import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";

const ALLOWED_LOCAL_PREFIXES = ["/brand/", "/about/", "/uploads/"];

function isBadImageUrl(url) {
  if (typeof url !== "string") return false;
  const clean = url.trim();
  if (!clean) return false;
  if (
    clean.startsWith("https://") ||
    clean.startsWith("http://") ||
    clean.startsWith("data:image/")
  ) {
    return false;
  }
  if (clean.startsWith("/")) {
    const pathname = clean.split(/[?#]/)[0] || "";
    return !ALLOWED_LOCAL_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  }
  return true;
}

function loadEnvIfPresent() {
  for (const file of [".env.local", ".env"]) {
    const full = path.join(process.cwd(), file);
    if (fs.existsSync(full) && typeof process.loadEnvFile === "function") {
      process.loadEnvFile(full);
      break;
    }
  }
}

async function writeBackup(db, dbName) {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const outDir = path.join(process.cwd(), "backups", `fix-bad-images-${dbName}-${stamp}`);
  fs.mkdirSync(outDir, { recursive: true });
  for (const name of ["users", "articles", "shows", "videos", "categories", "settings"]) {
    const docs = await db.collection(name).find({}).toArray();
    fs.writeFileSync(path.join(outDir, `${name}.json`), JSON.stringify(docs, null, 2), "utf8");
  }
  console.log(`JSON backup written to ${outDir}`);
}

async function main() {
  loadEnvIfPresent();
  const apply = process.argv.includes("--confirm");
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    console.error("MONGODB_URI is not set.");
    process.exit(1);
  }

  await mongoose.connect(uri, {
    dbName: process.env.MONGODB_DB?.trim() || undefined,
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
  });

  const db = mongoose.connection.db;
  const dbName = mongoose.connection.name;
  console.log(`Mode: ${apply ? "APPLY (--confirm)" : "DRY-RUN"} | DB: ${dbName}`);

  if (apply) {
    await writeBackup(db, dbName);
  }

  let totalFixed = 0;

  // Users / Authors
  const badUsers = await db
    .collection("users")
    .find({ avatar: { $type: "string", $ne: "" } })
    .toArray();
  for (const u of badUsers) {
    if (isBadImageUrl(u.avatar)) {
      totalFixed++;
      console.log(`[users] ${u.slug || u._id}: bad avatar -> ${u.avatar}`);
      if (apply) await db.collection("users").updateOne({ _id: u._id }, { $set: { avatar: "" } });
    }
  }

  // Articles
  const articles = await db.collection("articles").find({}).toArray();
  for (const a of articles) {
    const update = {};
    if (isBadImageUrl(a.heroImage?.src)) update["heroImage.src"] = "";
    if (isBadImageUrl(a.thumbnail?.src)) update["thumbnail.src"] = "";
    if (Object.keys(update).length > 0) {
      totalFixed += Object.keys(update).length;
      console.log(`[articles] ${a.slug}: bad image fields ->`, Object.keys(update));
      if (apply) await db.collection("articles").updateOne({ _id: a._id }, { $set: update });
    }
  }

  // Shows
  const shows = await db.collection("shows").find({}).toArray();
  for (const s of shows) {
    if (isBadImageUrl(s.coverImage)) {
      totalFixed++;
      console.log(`[shows] ${s.slug}: bad coverImage -> ${s.coverImage}`);
      if (apply)
        await db.collection("shows").updateOne({ _id: s._id }, { $set: { coverImage: "" } });
    }
  }

  // Videos
  const videos = await db.collection("videos").find({}).toArray();
  for (const v of videos) {
    if (isBadImageUrl(v.thumbnail)) {
      totalFixed++;
      console.log(`[videos] ${v.slug}: bad thumbnail -> ${v.thumbnail}`);
      if (apply)
        await db.collection("videos").updateOne({ _id: v._id }, { $set: { thumbnail: "" } });
    }
  }

  // Categories
  const categories = await db.collection("categories").find({}).toArray();
  for (const c of categories) {
    if (isBadImageUrl(c.coverImage)) {
      totalFixed++;
      console.log(`[categories] ${c.slug}: bad coverImage -> ${c.coverImage}`);
      if (apply)
        await db.collection("categories").updateOne({ _id: c._id }, { $set: { coverImage: "" } });
    }
  }

  // Settings
  const siteSetting = await db.collection("settings").findOne({ key: "site" });
  if (siteSetting?.value) {
    const setObj = {};
    if (isBadImageUrl(siteSetting.value.logoLightUrl)) setObj["value.logoLightUrl"] = "";
    if (isBadImageUrl(siteSetting.value.logoDarkUrl)) setObj["value.logoDarkUrl"] = "";
    if (isBadImageUrl(siteSetting.value.faviconUrl)) setObj["value.faviconUrl"] = "";
    if (isBadImageUrl(siteSetting.value.defaultSeo?.ogImage))
      setObj["value.defaultSeo.ogImage"] = "";
    if (Object.keys(setObj).length > 0) {
      totalFixed += Object.keys(setObj).length;
      console.log("[settings] site bad image fields ->", Object.keys(setObj));
      if (apply)
        await db.collection("settings").updateOne({ _id: siteSetting._id }, { $set: setObj });
    }
  }

  console.log(
    `Total bad/disallowed local image URLs found${apply ? " & nulled" : ""}: ${totalFixed}`
  );
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
