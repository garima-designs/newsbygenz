import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const confirm = process.argv.includes("--confirm");
const allowProduction = process.argv.includes("--i-know-this-is-production");
const ANUSHKA_SLUG = "anushka-roy-choudhary";
const ANUSHKA_EMAIL = "anushkaroychoudhary182001@gmail.com";

async function main() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    console.error("MONGODB_URI is not configured.");
    process.exit(1);
  }

  await mongoose.connect(uri, {
    dbName: process.env.MONGODB_DB?.trim() || undefined,
    family: 4,
  });

  const db = mongoose.connection.db;
  const dbName = mongoose.connection.name;
  console.log(`Connected database: ${dbName} (${confirm ? "APPLY MODE" : "DRY RUN"})`);

  if (confirm && !dbName.endsWith("_dev") && !dbName.endsWith("_test") && !allowProduction) {
    console.error(`Refusing to mutate database "${dbName}" without --i-know-this-is-production.`);
    await mongoose.disconnect();
    process.exit(1);
  }

  const users = await db
    .collection("users")
    .find({})
    .project({ name: 1, email: 1, slug: 1, role: 1, authorTitle: 1 })
    .toArray();

  const anushkaMatches = users.filter((u) => /anushka/i.test(String(u.name || "")));
  if (anushkaMatches.length > 1) {
    console.error(
      "Ambiguous multiple matches for Anushka; aborting Anushka update:",
      anushkaMatches.map((u) => ({ id: String(u._id), name: u.name, email: u.email, slug: u.slug }))
    );
    await mongoose.disconnect();
    process.exit(1);
  }

  const targetAnushka = users.find(
    (u) => u.slug === ANUSHKA_SLUG || String(u.email || "").toLowerCase() === ANUSHKA_EMAIL
  );
  if (!targetAnushka) {
    console.warn(`Anushka user record (${ANUSHKA_SLUG} / ${ANUSHKA_EMAIL}) was not found.`);
  }

  const updates = [];
  const skipped = [];
  for (const user of users) {
    const currentTitle = String(user.authorTitle || "").trim();
    const role = String(user.role || "").trim();
    const isAnushka = targetAnushka && String(user._id) === String(targetAnushka._id);

    if (isAnushka) {
      if (currentTitle !== "Senior Correspondent") {
        updates.push({
          _id: user._id,
          name: user.name,
          email: user.email,
          role,
          from: currentTitle || "(empty)",
          to: "Senior Correspondent",
        });
      }
      continue;
    }

    if (role !== "author" && role !== "editor") {
      skipped.push({ name: user.name, email: user.email, role: role || "(none)" });
      continue;
    }

    if (!currentTitle || currentTitle === "Contributor") {
      updates.push({
        _id: user._id,
        name: user.name,
        email: user.email,
        role,
        from: currentTitle || "(empty)",
        to: "Correspondent",
      });
    }
  }

  console.log(`Skipped non-editorial / super_admin accounts (${skipped.length}):`);
  for (const s of skipped) {
    console.log(`- ${s.name} (${s.email}, role=${s.role})`);
  }

  console.log(`Planned designation updates (${updates.length}):`);
  for (const u of updates) {
    console.log(`- ${u.name} (${u.email}, role=${u.role}): "${u.from}" -> "${u.to}"`);
  }

  if (!confirm) {
    console.log("Dry run complete. Re-run with --confirm after running npm run db:backup.");
    await mongoose.disconnect();
    return;
  }

  for (const u of updates) {
    await db.collection("users").updateOne({ _id: u._id }, { $set: { authorTitle: u.to } });
  }
  console.log(`Applied ${updates.length} designation update(s).`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
