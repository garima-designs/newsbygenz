import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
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

async function runAdminReset() {
  loadEnvIfPresent();
  const isConfirm = process.argv.includes("--confirm");
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("MONGODB_URI is required.");
  }

  const email = process.env.ADMIN_SEED_EMAIL?.trim().toLowerCase() || "";
  const password = process.env.ADMIN_SEED_PASSWORD ?? "";

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("ADMIN_SEED_EMAIL must be set to a valid email address in env.");
  }
  if (!password || password.length < 12) {
    throw new Error("ADMIN_SEED_PASSWORD must be set to at least 12 characters in env.");
  }

  const explicitDb = process.env.MONGODB_DB?.trim();
  const dbName = explicitDb || extractDbName(uri) || "(default)";

  if (!isConfirm) {
    console.log(
      `DRY RUN: would create/update super_admin account "${email}" in database "${dbName}" (pass --confirm to apply).`
    );
    return;
  }

  await mongoose.connect(uri, {
    dbName: explicitDb || undefined,
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
  });

  const db = mongoose.connection.db;
  const now = new Date();
  const passwordHash = await bcrypt.hash(password, 12);

  const existing = await db.collection("users").findOne({ email });
  if (existing) {
    await db.collection("users").updateOne(
      { _id: existing._id },
      {
        $set: {
          passwordHash,
          role: "super_admin",
          status: "active",
          mustChangePassword: false,
          updatedAt: now,
        },
      }
    );
    console.log(
      `Updated super_admin credentials for "${email}" in database "${mongoose.connection.name}".`
    );
  } else {
    await db.collection("users").insertOne({
      name: "Super Admin",
      slug: "super-admin",
      email,
      passwordHash,
      role: "super_admin",
      status: "active",
      authorTitle: "Editor-in-Chief",
      avatar: "",
      bio: "Newsroom administrator managing Khabar By GenZ editorial workflows.",
      joinedAt: now,
      mustChangePassword: false,
      createdAt: now,
      updatedAt: now,
    });
    console.log(
      `Created super_admin account "${email}" in database "${mongoose.connection.name}".`
    );
  }

  await mongoose.disconnect();
}

runAdminReset().catch(async (err) => {
  console.error("admin:reset failed:", err instanceof Error ? err.message : String(err));
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
