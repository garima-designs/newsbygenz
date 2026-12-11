import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";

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

const ROLE_PRIORITY = { super_admin: 3, editor: 2, author: 1 };

async function main() {
  loadEnvLocal();
  const confirm = process.argv.slice(2).includes("--confirm");

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("MONGODB_URI is required.");
    process.exit(1);
  }
  const dbName = process.env.MONGODB_DB?.trim();
  await mongoose.connect(uri, dbName ? { dbName } : {});

  try {
    const db = mongoose.connection.db;
    const users = await db.collection("users").find({}).toArray();
    const articles = await db
      .collection("articles")
      .find({}, { projection: { _id: 1, author: 1, coAuthors: 1 } })
      .toArray();

    const refCountByUser = new Map();
    for (const u of users) refCountByUser.set(u._id.toString(), 0);
    for (const a of articles) {
      if (a.author) {
        const k = a.author.toString();
        refCountByUser.set(k, (refCountByUser.get(k) || 0) + 1);
      }
      if (Array.isArray(a.coAuthors)) {
        for (const co of a.coAuthors) {
          const k = co.toString();
          refCountByUser.set(k, (refCountByUser.get(k) || 0) + 1);
        }
      }
    }

    const byName = new Map();
    for (const u of users) {
      const key = String(u.name || "")
        .trim()
        .toLowerCase();
      if (!key) continue;
      if (!byName.has(key)) byName.set(key, []);
      byName.get(key).push(u);
    }

    const duplicateGroups = Array.from(byName.values()).filter((group) => group.length > 1);
    console.log(
      `[dedupe-authors] ${confirm ? "APPLY" : "DRY-RUN"} mode: scanned ${users.length} author/user docs; found ${duplicateGroups.length} duplicate name group(s).`
    );

    let mergedCount = 0;
    let deletedCount = 0;

    for (const group of duplicateGroups) {
      const sorted = [...group].sort((a, b) => {
        const refDiff =
          (refCountByUser.get(b._id.toString()) || 0) - (refCountByUser.get(a._id.toString()) || 0);
        if (refDiff !== 0) return refDiff;
        const roleDiff = (ROLE_PRIORITY[b.role] || 0) - (ROLE_PRIORITY[a.role] || 0);
        if (roleDiff !== 0) return roleDiff;
        if (a.status === "active" && b.status !== "active") return -1;
        if (b.status === "active" && a.status !== "active") return 1;
        return new Date(a.joinedAt || a.createdAt || 0) - new Date(b.joinedAt || b.createdAt || 0);
      });

      const survivor = sorted[0];
      const duplicates = sorted.slice(1);
      console.log(
        `  Group "${survivor.name}": keep _id=${survivor._id} slug=${survivor.slug} (${refCountByUser.get(survivor._id.toString()) || 0} refs)`
      );

      for (const dup of duplicates) {
        const refs = refCountByUser.get(dup._id.toString()) || 0;
        console.log(`    - duplicate _id=${dup._id} slug=${dup.slug} (${refs} refs)`);
        if (!confirm) continue;

        // 1) Reassign lead author references
        await db
          .collection("articles")
          .updateMany({ author: dup._id }, { $set: { author: survivor._id } });

        // 2) Reassign coAuthors references and remove duplicates/self-links
        const coArticles = await db.collection("articles").find({ coAuthors: dup._id }).toArray();
        for (const art of coArticles) {
          const leadId = art.author ? art.author.toString() : "";
          const nextCo = [];
          const seen = new Set();
          for (const entry of art.coAuthors || []) {
            const nextId = entry.equals(dup._id) ? survivor._id : entry;
            const key = nextId.toString();
            if (key === leadId || seen.has(key)) continue;
            seen.add(key);
            nextCo.push(nextId);
          }
          await db
            .collection("articles")
            .updateOne({ _id: art._id }, { $set: { coAuthors: nextCo } });
        }

        // 3) Reassign media / revision metadata cleanly
        await db
          .collection("media")
          .updateMany({ uploadedBy: dup._id }, { $set: { uploadedBy: survivor._id } });
        await db
          .collection("articlerevisions")
          .updateMany({ editorId: dup._id }, { $set: { editorId: survivor._id } });

        mergedCount += 1;

        // Safety guard: never delete an author that still has any article referencing it
        const remainingArticleRefs = await db.collection("articles").countDocuments({
          $or: [{ author: dup._id }, { coAuthors: dup._id }],
        });
        if (remainingArticleRefs === 0) {
          await db.collection("users").deleteOne({ _id: dup._id });
          deletedCount += 1;
        } else {
          console.warn(
            `    ! Skipped deleting ${dup._id}: ${remainingArticleRefs} article reference(s) remain.`
          );
        }
      }
    }

    if (confirm) {
      await db.collection("users").createIndex({ slug: 1 }, { unique: true });
      console.log(
        `[dedupe-authors] Completed: merged ${mergedCount} duplicate(s), deleted ${deletedCount} zero-ref doc(s), verified unique slug index.`
      );
    } else {
      console.log("[dedupe-authors] Dry-run complete. Re-run with --confirm to merge duplicates.");
    }
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error("[dedupe-authors] Failed:", err);
  process.exit(1);
});
