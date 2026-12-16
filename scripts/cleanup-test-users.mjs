/**
 * Safe inspection and cleanup utility for seeded/test user accounts.
 * Runs in DRY-RUN mode by default and writes ZERO database changes unless `--confirm` is passed.
 *
 * Usage:
 *   node scripts/cleanup-test-users.mjs
 *   node scripts/cleanup-test-users.mjs --confirm [--i-know-this-is-production]
 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import mongoose from "mongoose";

const KNOWN_TEST_EMAILS = new Set([
  "rohan@khabarbygenz.in",
  "kabir@khabarbygenz.in",
  "meera@khabarbygenz.in",
  "devansh@khabarbygenz.in",
  "sana@khabarbygenz.in",
  "tanya@khabarbygenz.in",
  "aanya@khabarbygenz.in",
  "aanya.sharma@khabarbygenz.in",
]);

const PROTECTED_EMAILS = new Set(["admin@khabarbygenz.in"]);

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

function classifyUser(user, stats) {
  const email = String(user.email || "")
    .trim()
    .toLowerCase();
  const name = String(user.name || "")
    .trim()
    .toLowerCase();

  const isProtectedRole = user.role === "super_admin";
  const isProtectedEmail = PROTECTED_EMAILS.has(email);
  const isSwetaOrGmail = name.includes("sweta") || email.endsWith("@gmail.com");

  const isKnownTestEmail =
    KNOWN_TEST_EMAILS.has(email) || email.endsWith("@test.local") || email.endsWith("@example.com");
  const looksDummyTest =
    /^test\b|^sample\b|^demo\b/.test(name) && email.endsWith("@khabarbygenz.in");

  if (isProtectedRole || isProtectedEmail || isSwetaOrGmail) {
    return {
      classification: "PROTECTED",
      reason: isProtectedRole
        ? "super_admin role"
        : isProtectedEmail
          ? "primary admin account"
          : "real editorial/verified account",
    };
  }

  if (isKnownTestEmail || looksDummyTest) {
    if (stats.published > 0) {
      return {
        classification: "HOLD (OWNS PUBLISHED ARTICLES)",
        reason: `matches test pattern (${email}) but owns ${stats.published} published article(s)`,
      };
    }
    return {
      classification: "CANDIDATE_DELETE",
      reason: isKnownTestEmail ? "known seeded/test email" : "test/demo account pattern",
    };
  }

  return {
    classification: "KEEP (UNCLASSIFIED REAL ACCOUNT)",
    reason: "non-test account — preserved",
  };
}

export async function runCleanupTestUsers({
  confirm = false,
  allowProduction = false,
  reassignDraftsToAdmin = false,
} = {}) {
  if (!process.env.MONGODB_URI?.trim()) {
    loadEnvIfPresent();
  }
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) throw new Error("MONGODB_URI is required.");

  const explicitDb = process.env.MONGODB_DB?.trim();
  const dbName = (explicitDb || extractDbName(uri) || "").trim();
  const isDevOrTest = /_(dev|test)$/i.test(dbName);

  if (confirm && !isDevOrTest && !allowProduction) {
    throw new Error(
      `Refusing to write to database "${dbName}" without --i-know-this-is-production.`
    );
  }

  const shouldDisconnect = mongoose.connection.readyState === 0;
  if (shouldDisconnect) {
    await mongoose.connect(uri, {
      dbName: explicitDb || undefined,
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
    });
  }

  try {
    const db = mongoose.connection.db;
    const users = await db
      .collection("users")
      .find({}, { projection: { passwordHash: 0 } })
      .sort({ createdAt: 1, joinedAt: 1 })
      .toArray();

    const [articleAgg, coAuthorAgg, mediaAgg, auditAgg] = await Promise.all([
      db
        .collection("articles")
        .aggregate([
          {
            $group: {
              _id: "$author",
              total: { $sum: 1 },
              published: { $sum: { $cond: [{ $eq: ["$status", "published"] }, 1, 0] } },
              draft: { $sum: { $cond: [{ $eq: ["$status", "draft"] }, 1, 0] } },
              scheduled: { $sum: { $cond: [{ $eq: ["$status", "scheduled"] }, 1, 0] } },
            },
          },
        ])
        .toArray(),
      db
        .collection("articles")
        .aggregate([
          { $unwind: "$coAuthors" },
          { $group: { _id: "$coAuthors", count: { $sum: 1 } } },
        ])
        .toArray(),
      db
        .collection("media")
        .aggregate([{ $group: { _id: "$uploadedBy", count: { $sum: 1 } } }])
        .toArray(),
      db
        .collection("auditlogs")
        .aggregate([{ $group: { _id: "$actorId", count: { $sum: 1 } } }])
        .toArray(),
    ]);

    const artMap = new Map(
      articleAgg.map((r) => [
        String(r._id),
        {
          total: Number(r.total || 0),
          published: Number(r.published || 0),
          draft: Number(r.draft || 0),
          scheduled: Number(r.scheduled || 0),
        },
      ])
    );
    const coMap = new Map(coAuthorAgg.map((r) => [String(r._id), Number(r.count || 0)]));
    const mediaMap = new Map(mediaAgg.map((r) => [String(r._id), Number(r.count || 0)]));
    const auditMap = new Map(auditAgg.map((r) => [String(r._id), Number(r.count || 0)]));

    const rows = users.map((u) => {
      const id = String(u._id);
      const articles = artMap.get(id) ?? { total: 0, published: 0, draft: 0, scheduled: 0 };
      const coAuthorCount = coMap.get(id) ?? 0;
      const mediaCount = mediaMap.get(id) ?? 0;
      const auditCount = auditMap.get(id) ?? 0;
      const { classification, reason } = classifyUser(u, articles);

      return {
        id,
        name: u.name || "",
        email: u.email || "",
        slug: u.slug || "",
        role: u.role || "author",
        status: u.status || "active",
        articles,
        coAuthorCount,
        mediaCount,
        auditCount,
        classification,
        reason,
      };
    });

    const candidates = rows.filter((r) => r.classification === "CANDIDATE_DELETE");

    if (!confirm) {
      return {
        mode: "dry-run",
        database: mongoose.connection.name,
        totalUsers: rows.length,
        candidateCount: candidates.length,
        users: rows,
      };
    }

    const blocked = candidates.filter((c) => c.articles.total > 0 && !reassignDraftsToAdmin);
    if (blocked.length > 0) {
      throw new Error(
        `Refusing to delete candidate(s) that still own articles (${blocked.map((b) => b.email).join(", ")}). Reassign or inspect first.`
      );
    }

    if (candidates.length === 0) {
      return {
        mode: "confirmed",
        database: mongoose.connection.name,
        deletedCount: 0,
        users: rows,
      };
    }

    // Write pre-delete JSON backup of impacted collections
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const backupDir = path.join(
      process.cwd(),
      "backups",
      `cleanup-users-${mongoose.connection.name}-${stamp}`
    );
    fs.mkdirSync(backupDir, { recursive: true });
    const candidateObjectIds = candidates.map((c) => new mongoose.Types.ObjectId(c.id));
    const userBackup = await db
      .collection("users")
      .find({ _id: { $in: candidateObjectIds } })
      .toArray();
    fs.writeFileSync(
      path.join(backupDir, "deleted-users-backup.json"),
      JSON.stringify(userBackup, null, 2),
      "utf8"
    );

    if (reassignDraftsToAdmin) {
      const superAdmin = await db
        .collection("users")
        .findOne({ role: "super_admin", status: "active" });
      if (!superAdmin) {
        throw new Error("No active super_admin available for article reassignment.");
      }
      await db
        .collection("articles")
        .updateMany(
          { author: { $in: candidateObjectIds }, status: { $ne: "published" } },
          { $set: { author: superAdmin._id } }
        );
    }

    // Clean coAuthors references and unlink media.uploadedBy without deleting media records
    await db
      .collection("articles")
      .updateMany(
        { coAuthors: { $in: candidateObjectIds } },
        { $pull: { coAuthors: { $in: candidateObjectIds } } }
      );
    await db
      .collection("media")
      .updateMany({ uploadedBy: { $in: candidateObjectIds } }, { $set: { uploadedBy: null } });

    const delRes = await db.collection("users").deleteMany({ _id: { $in: candidateObjectIds } });

    return {
      mode: "confirmed",
      database: mongoose.connection.name,
      deletedCount: delRes.deletedCount ?? 0,
      backupPath: backupDir,
      deletedEmails: candidates.map((c) => c.email),
    };
  } finally {
    if (shouldDisconnect) {
      await mongoose.disconnect();
    }
  }
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith("cleanup-test-users.mjs")
) {
  const args = new Set(process.argv.slice(2));
  const confirm = args.has("--confirm");
  const allowProduction = args.has("--i-know-this-is-production");
  const reassignDraftsToAdmin = args.has("--reassign-drafts");

  runCleanupTestUsers({ confirm, allowProduction, reassignDraftsToAdmin })
    .then((res) => {
      console.log(JSON.stringify(res, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error("cleanup-test-users failed:", err.message);
      process.exit(1);
    });
}
