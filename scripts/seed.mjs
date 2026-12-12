import crypto from "node:crypto";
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

function assertSafeDb(dbName) {
  if (!dbName || (!dbName.endsWith("_dev") && !dbName.endsWith("_test"))) {
    throw new Error(
      `Refusing to seed "${dbName || "(unset)"}". Target database name must end with _dev or _test.`
    );
  }
}

const CATEGORIES_SEED = [
  {
    slug: "politiq",
    label: "PolitiQ",
    labelHi: "",
    description: "Politics, policy, governance, and civic accountability simplified for Gen Z.",
    descriptionHi: "",
    coverImage: "/brand/logo-app-icon.png",
    color: "#0d44dc",
    showInNav: true,
    showOnHomepage: true,
    legacySlugs: ["politics"],
    status: "active",
    order: 1,
    subTags: ["Governance", "Parliament", "Diplomacy", "Elections", "Legal", "Policy"],
  },
  {
    slug: "social-samaaj",
    label: "Social Samaaj",
    labelHi: "",
    description: "Society, communities, public issues, education, and human stories across India.",
    descriptionHi: "",
    coverImage: "/brand/logo-app-icon.png",
    color: "#e6242d",
    showInNav: true,
    showOnHomepage: true,
    legacySlugs: ["social-samaj"],
    status: "active",
    order: 2,
    subTags: ["Civic Life", "Education", "People", "Mental Health", "Culture", "Society"],
  },
  {
    slug: "private-patrachaar",
    label: "Private Patrachaar",
    labelHi: "",
    description: "Sharp letters, unfiltered essays, youth opinions, and personal dispatches.",
    descriptionHi: "",
    coverImage: "/brand/logo-app-icon.png",
    color: "#0d44dc",
    showInNav: true,
    showOnHomepage: true,
    legacySlugs: ["private-patrachar"],
    status: "active",
    order: 3,
    subTags: ["Letters", "Opinions", "Essays", "Perspectives", "Debate"],
  },
  {
    slug: "desi-archive",
    label: "Desi Archive",
    labelHi: "",
    description: "Heritage, history, architecture, crafts, and cultural roots revisited.",
    descriptionHi: "",
    coverImage: "/brand/logo-app-icon.png",
    color: "#0d44dc",
    showInNav: true,
    showOnHomepage: true,
    legacySlugs: ["the-desi-archive", "virasaat"],
    status: "active",
    order: 4,
    subTags: ["Heritage", "History", "Architecture", "Traditions", "Archive"],
  },
  {
    slug: "entertainment-zila",
    label: "Entertainment Zila",
    labelHi: "",
    description: "Cinema, music, OTT releases, pop culture, and digital creator spotlights.",
    descriptionHi: "",
    coverImage: "/brand/logo-app-icon.png",
    color: "#e6242d",
    showInNav: true,
    showOnHomepage: true,
    legacySlugs: ["zila-entertainment"],
    status: "active",
    order: 5,
    subTags: ["Cinema", "Music", "OTT", "Pop Culture", "Creators"],
  },
  {
    slug: "genz-awaaz",
    label: "GenZ Awaaz",
    labelHi: "",
    description: "Campus voices, youth movements, trends, lifestyle, and unfiltered perspectives.",
    descriptionHi: "",
    coverImage: "/brand/logo-app-icon.png",
    color: "#0d44dc",
    showInNav: true,
    showOnHomepage: true,
    legacySlugs: ["gen-z-awaaz"],
    status: "active",
    order: 6,
    subTags: ["Campus", "Voices", "Trends", "Lifestyle", "Career", "Gaming"],
  },
  {
    slug: "geo-tea",
    label: "Geo Tea",
    labelHi: "",
    description: "Global affairs, geopolitics, diplomacy, and world stories that hit home.",
    descriptionHi: "",
    coverImage: "/brand/logo-app-icon.png",
    color: "#e6242d",
    showInNav: true,
    showOnHomepage: true,
    legacySlugs: ["geotea"],
    status: "active",
    order: 7,
    subTags: ["World", "Diplomacy", "Geopolitics", "Global Youth", "Explainers"],
  },
];

async function runSeed() {
  loadEnvIfPresent();
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("MONGODB_URI is required.");
  }

  const explicitDb = process.env.MONGODB_DB?.trim();
  const dbName = explicitDb || extractDbName(uri);
  assertSafeDb(dbName);

  await mongoose.connect(uri, {
    dbName: explicitDb || undefined,
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
  });

  const isForce = process.argv.includes("--force");
  const db = mongoose.connection.db;
  const now = new Date();

  const existingUserCount = await db.collection("users").countDocuments({});
  if (existingUserCount > 0 && !isForce) {
    throw new Error(
      `Refusing to run db:seed: database "${mongoose.connection.name}" already contains ${existingUserCount} user(s). Pass --force to seed non-destructively (existing user credentials are never overwritten).`
    );
  }
  if (existingUserCount > 0 && isForce) {
    console.warn(
      `WARNING: Running db:seed with --force against database "${mongoose.connection.name}" containing ${existingUserCount} user(s). Existing credentials will NOT be modified.`
    );
  }

  // 1. Upsert the 7 Official Categories (idempotent; preserves any manually edited Hindi label)
  for (const cat of CATEGORIES_SEED) {
    await db.collection("categories").updateOne(
      { slug: cat.slug },
      {
        $set: {
          label: cat.label,
          description: cat.description,
          coverImage: cat.coverImage,
          color: cat.color,
          showInNav: cat.showInNav,
          showOnHomepage: cat.showOnHomepage,
          legacySlugs: cat.legacySlugs,
          status: cat.status,
          order: cat.order,
          subTags: cat.subTags,
          updatedAt: now,
        },
        $setOnInsert: {
          labelHi: cat.labelHi,
          descriptionHi: cat.descriptionHi,
          createdAt: now,
        },
      },
      { upsert: true }
    );
  }

  // 2. Seed initial Super Admin user ONLY when absent (NEVER overwrite or regenerate credentials)
  const adminEmail = (
    process.env.ADMIN_SEED_EMAIL?.trim() || "admin@khabarbygenz.in"
  ).toLowerCase();
  const envPassword = process.env.ADMIN_SEED_PASSWORD?.trim();
  const existingAdmin = await db.collection("users").findOne({ email: adminEmail });

  let generatedAdminPassword = null;

  if (!existingAdmin) {
    const rawPw = envPassword || crypto.randomBytes(12).toString("base64url");
    if (!envPassword) generatedAdminPassword = rawPw;
    const adminPasswordHash = await bcrypt.hash(rawPw, 12);

    await db.collection("users").insertOne({
      name: "Super Admin",
      slug: "super-admin",
      email: adminEmail,
      passwordHash: adminPasswordHash,
      role: "super_admin",
      status: "active",
      authorTitle: "Editor-in-Chief",
      avatar: "",
      bio: "Newsroom administrator managing Khabar By GenZ editorial workflows.",
      joinedAt: new Date("2025-01-01T00:00:00Z"),
      mustChangePassword: !envPassword,
      createdAt: now,
      updatedAt: now,
    });
  } else {
    console.log(`Preserving existing credentials for "${adminEmail}" without overwriting.`);
  }

  // 3. Upsert Default Site & Homepage Settings
  await db.collection("settings").updateOne(
    { key: "site" },
    {
      $set: { updatedAt: now },
      $setOnInsert: {
        key: "site",
        value: {
          siteName: "Khabar By GenZ",
          tagline: "Fresh facts. Real voices. Youth-first journalism.",
          contactEmail: "contact@khabarbygenz.in",
          featuredCount: 4,
          logoLightUrl: "/brand/logo-horizontal.png?v=3",
          logoDarkUrl: "/brand/logo-horizontal.png?v=3",
          faviconUrl: "/brand/logo-app-icon.png",
          subscribeText: "Subscribe now",
          subscribeUrl: "/contact",
          defaultWeatherCity: "Mohali",
          defaultWeatherLat: 30.7046,
          defaultWeatherLon: 76.7179,
          defaultLanguage: "en",
          analyticsId: "",
          maintenanceMode: false,
          announcementBanner: { enabled: false, text: "", href: "" },
          navItems: [],
          footerLinks: [],
          defaultSeo: {
            title: "Khabar By GenZ — Youth-First Indian News & Culture",
            description:
              "Independent youth journalism covering Indian politics, startups, social change, personal finance, heritage, and sports.",
            ogImage: "/brand/logo-app-icon.png",
          },
          socialLinks: {
            youtube: "https://www.youtube.com/@khabarbygenz",
            instagram: "https://instagram.com/khabarbygenz",
            facebook: "https://facebook.com/khabarbygenz",
            x: "https://x.com/khabarbygenz",
            linkedin: "https://linkedin.com/company/khabarbygenz",
          },
        },
        createdAt: now,
      },
    },
    { upsert: true }
  );

  await db.collection("settings").updateOne(
    { key: "homepage" },
    {
      $set: { updatedAt: now },
      $setOnInsert: {
        key: "homepage",
        value: {
          heroMode: "auto",
          heroSlideCount: 4,
          heroAutoplay: true,
          heroIntervalMs: 6000,
          pinnedArticleIds: [],
          trendingMode: "auto",
          manualTrendingIds: [],
          breakingTicker: { enabled: false, text: "", textHi: "", href: "", expiresAt: "" },
          sections: [],
        },
        createdAt: now,
      },
    },
    { upsert: true }
  );

  const counts = {
    categories: await db.collection("categories").countDocuments(),
    users: await db.collection("users").countDocuments(),
    articles: await db.collection("articles").countDocuments(),
    shows: await db.collection("shows").countDocuments(),
    videos: await db.collection("videos").countDocuments(),
    enquiries: await db.collection("enquiries").countDocuments(),
    settings: await db.collection("settings").countDocuments(),
  };

  console.log(
    `Seeded database "${mongoose.connection.name}" cleanly (essentials only):`,
    JSON.stringify(counts)
  );
  if (generatedAdminPassword) {
    console.log(
      `Generated ONE-TIME super_admin password for ${adminEmail}: ${generatedAdminPassword}`
    );
  } else {
    console.log(`Super admin ready (${adminEmail}).`);
  }

  await mongoose.disconnect();
}

runSeed().catch(async (err) => {
  console.error("db:seed failed:", err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
