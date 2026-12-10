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
    labelHi: "पॉलिटिक्यू",
    description: "Politics, policy, governance, and youth civic accountability in India.",
    coverImage: "/brand/logo-app-icon.png",
    color: "#0d44dc",
    showInNav: true,
    status: "active",
    order: 1,
    subTags: ["Governance", "Parliament", "Diplomacy", "Elections", "Legal", "Policy"],
  },
  {
    slug: "genz",
    label: "Social Circuit",
    labelHi: "सोशल सर्किट",
    description: "Youth ideas, campus trends, gaming, creators, and stories shaping Gen Z India.",
    coverImage: "/brand/logo-app-icon.png",
    color: "#0d44dc",
    showInNav: true,
    status: "active",
    order: 2,
    subTags: ["Campus", "Gaming", "Trends", "Lifestyle", "Voices", "Career"],
  },
  {
    slug: "samajik-vibe",
    label: "Samaj Central",
    labelHi: "समाज सेंट्रल",
    description: "Society, communities, public health, education, and local changemakers.",
    coverImage: "/brand/logo-app-icon.png",
    color: "#e6242d",
    showInNav: true,
    status: "active",
    order: 3,
    subTags: ["Civic Life", "Education", "People", "Mental Health", "Culture", "Travel"],
  },
  {
    slug: "hisaab-kitaab",
    label: "Hisaab Kitaab",
    labelHi: "हिसाब किताब",
    description: "Budgets, RBI policy, personal finance, markets, and jobs explained simply.",
    coverImage: "/brand/logo-app-icon.png",
    color: "#e6242d",
    showInNav: true,
    status: "active",
    order: 4,
    subTags: ["Markets", "Budget", "Finance", "Economy", "Policy", "Jobs"],
  },
  {
    slug: "hustle",
    label: "Hustle",
    labelHi: "हसल",
    description: "Startups, side-hustles, creator businesses, gig economy, and future skills.",
    coverImage: "/brand/logo-app-icon.png",
    color: "#e6242d",
    showInNav: true,
    status: "active",
    order: 5,
    subTags: ["Startups", "Creators", "Side-Hustle", "Gig Economy", "Skills", "Work Culture"],
  },
  {
    slug: "virasaat",
    label: "The Desi Archive",
    labelHi: "द देसी आर्काइव",
    description: "Heritage monuments, crafts, folk traditions, and living Indian history.",
    coverImage: "/brand/logo-app-icon.png",
    color: "#0d44dc",
    showInNav: true,
    status: "active",
    order: 6,
    subTags: ["Architecture", "Traditions", "Archive"],
  },
  {
    slug: "sports-zila",
    label: "Sports Zila",
    labelHi: "स्पोर्ट्स ज़िला",
    description: "Cricket, athletics, grassroots stadiums, and young Indian champions.",
    coverImage: "/brand/logo-app-icon.png",
    color: "#0d44dc",
    showInNav: true,
    status: "active",
    order: 7,
    subTags: ["Cricket", "Athletics", "Grassroots"],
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

  // 1. Upsert the 7 Canonical Categories (idempotent)
  for (const cat of CATEGORIES_SEED) {
    await db.collection("categories").updateOne(
      { slug: cat.slug },
      {
        $set: {
          label: cat.label,
          labelHi: cat.labelHi,
          description: cat.description,
          coverImage: cat.coverImage,
          color: cat.color,
          showInNav: cat.showInNav,
          status: cat.status,
          order: cat.order,
          subTags: cat.subTags,
          updatedAt: now,
        },
        $setOnInsert: { createdAt: now },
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
          showEnglishInHindiMode: true,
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
