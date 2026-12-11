import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import sharp from "sharp";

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

function extractImageSrcs(html) {
  if (typeof html !== "string" || !html) return [];
  const urls = [];
  const regex = /<img[^>]+src=["']([^"']+)["']/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    if (match[1]) urls.push(match[1].trim());
  }
  return urls;
}

function extractCloudinaryPublicId(publicUrl) {
  if (!publicUrl.includes("res.cloudinary.com")) return "";
  const idx = publicUrl.indexOf("/image/upload/");
  if (idx === -1) return "";
  let rest = publicUrl.slice(idx + "/image/upload/".length);
  const parts = rest.split("/");
  if (parts[0] && !/^v\d+$/.test(parts[0]) && /^[a-z]{1,4}_[^/]+/i.test(parts[0])) {
    rest = parts.slice(1).join("/");
  }
  rest = rest.replace(/^v\d+\//, "");
  return rest.replace(/\.[a-z0-9]+(?:\?.*)?$/i, "");
}

function shouldSkipUrl(url) {
  if (!url || typeof url !== "string") return true;
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith("data:")) return true;
  if (trimmed.startsWith("/brand/") || trimmed.startsWith("/about/")) return true;
  return false;
}

function resolveUploadRoot() {
  const configured = process.env.UPLOAD_DIR?.trim();
  return configured
    ? path.resolve(process.cwd(), configured)
    : path.join(process.cwd(), "public", "uploads");
}

async function main() {
  loadEnvLocal();
  const args = new Set(process.argv.slice(2));
  const confirm = args.has("--confirm");

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("MONGODB_URI is required.");
    process.exit(1);
  }
  const dbName = process.env.MONGODB_DB?.trim();
  await mongoose.connect(uri, dbName ? { dbName } : {});

  try {
    const db = mongoose.connection.db;
    const [articles, users, categories, shows, videos, settings, existingMedia] = await Promise.all(
      [
        db.collection("articles").find({}).toArray(),
        db.collection("users").find({}).toArray(),
        db.collection("categories").find({}).toArray(),
        db.collection("shows").find({}).toArray(),
        db.collection("videos").find({}).toArray(),
        db.collection("settings").find({}).toArray(),
        db.collection("media").find({}).toArray(),
      ]
    );

    const adminUser = users.find((u) => u.role === "super_admin") || users[0] || null;
    const knownUrls = new Set();
    for (const m of existingMedia) {
      if (m.url) knownUrls.add(m.url);
      if (m.secure_url) knownUrls.add(m.secure_url);
    }

    const candidates = new Map();
    const recordCandidate = (url, kind, alt, caption, credit, ownerId) => {
      if (shouldSkipUrl(url) || knownUrls.has(url)) return;
      if (!candidates.has(url)) {
        candidates.set(url, {
          url,
          kind,
          alt: (alt || path.basename(url.split("?")[0] || "image")).slice(0, 200),
          caption: (caption || "").slice(0, 300),
          credit: (credit || "").slice(0, 140),
          uploadedBy: ownerId || adminUser?._id || new mongoose.Types.ObjectId(),
        });
      }
    };

    for (const a of articles) {
      recordCandidate(
        a.heroImage?.src,
        "cover",
        a.heroImage?.alt || a.title,
        a.heroImage?.caption,
        a.heroImage?.credit,
        a.author
      );
      recordCandidate(a.thumbnail?.src, "cover", a.thumbnail?.alt || a.title, "", "", a.author);
      recordCandidate(a.seo?.ogImage, "cover", a.title, "", "", a.author);
      for (const bodyUrl of [
        ...extractImageSrcs(a.body),
        ...extractImageSrcs(a.bodyHi),
        ...extractImageSrcs(a.translations?.hi?.body),
      ]) {
        recordCandidate(bodyUrl, "body", a.title, "", "", a.author);
      }
    }

    for (const u of users) {
      recordCandidate(u.avatar, "avatar", `${u.name || "Author"} avatar`, "", "", u._id);
    }
    for (const c of categories) {
      recordCandidate(
        c.coverImage,
        "general",
        `${c.label || c.slug} cover`,
        "",
        "",
        adminUser?._id
      );
    }
    for (const s of shows) {
      recordCandidate(
        s.coverImage,
        "general",
        `${s.title || s.slug} poster`,
        "",
        "",
        adminUser?._id
      );
    }
    for (const v of videos) {
      recordCandidate(
        v.thumbnail,
        "general",
        `${v.title || v.slug} thumbnail`,
        "",
        "",
        adminUser?._id
      );
    }
    for (const st of settings) {
      const val = st.value || {};
      recordCandidate(val.logoLightUrl, "general", "Site logo light", "", "", adminUser?._id);
      recordCandidate(val.logoDarkUrl, "general", "Site logo dark", "", "", adminUser?._id);
      recordCandidate(val.faviconUrl, "general", "Site favicon", "", "", adminUser?._id);
      recordCandidate(
        val.defaultSeo?.ogImage,
        "general",
        "Default OG image",
        "",
        "",
        adminUser?._id
      );
    }

    console.log(
      `[backfill-media] ${confirm ? "APPLY" : "DRY-RUN"} mode: scanned ${articles.length} articles, ${users.length} users, ${categories.length} categories, ${shows.length} shows, ${videos.length} videos, ${settings.length} settings.`
    );
    console.log(
      `[backfill-media] Existing Media docs: ${existingMedia.length} | Missing URLs to backfill: ${candidates.size}`
    );

    if (!confirm) {
      for (const [url, meta] of candidates.entries()) {
        console.log(`  - [would create] (${meta.kind}) ${url}`);
      }
      console.log(
        "[backfill-media] Dry-run complete. Re-run with --confirm to insert Media records."
      );
      return;
    }

    const uploadsRoot = resolveUploadRoot();
    let created = 0;

    for (const [url, meta] of candidates.entries()) {
      let size = 1;
      let width = 0;
      let height = 0;
      let format = "webp";
      let mime = "image/webp";
      let hash = crypto.createHash("sha256").update(url).digest("hex");
      let blurDataURL = "";

      if (url.startsWith("/uploads/")) {
        const rel = url.replace(/^\/uploads\//, "").split("?")[0];
        const abs = path.join(uploadsRoot, rel);
        if (fs.existsSync(abs)) {
          const buf = fs.readFileSync(abs);
          size = buf.length;
          hash = crypto.createHash("sha256").update(buf).digest("hex");
          try {
            const imgMeta = await sharp(buf).metadata();
            width = imgMeta.width || 0;
            height = imgMeta.height || 0;
            format = imgMeta.format || "webp";
            mime =
              format === "png" ? "image/png" : format === "jpeg" ? "image/jpeg" : `image/${format}`;
            const tiny = await sharp(buf)
              .resize(16, 10, { fit: "fill" })
              .webp({ quality: 45 })
              .toBuffer();
            blurDataURL = `data:image/webp;base64,${tiny.toString("base64")}`;
          } catch {
            // Keep basic stats
          }
        }
      } else if (url.includes(".png")) {
        format = "png";
        mime = "image/png";
      }

      const publicId = extractCloudinaryPublicId(url);
      const filename =
        path.basename(url.split("?")[0] || "image.webp").slice(0, 120) || "image.webp";

      await db.collection("media").insertOne({
        url,
        secure_url: url,
        public_id: publicId,
        avifUrl: "",
        thumbUrl: url,
        blurDataURL,
        filename,
        mime,
        format,
        size,
        bytes: size,
        width,
        height,
        hash,
        kind: meta.kind,
        alt: meta.alt,
        caption: meta.caption,
        credit: meta.credit,
        uploadedBy: meta.uploadedBy,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      created += 1;
    }

    console.log(`[backfill-media] Inserted ${created} Media document(s).`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error("[backfill-media] Failed:", err);
  process.exit(1);
});
