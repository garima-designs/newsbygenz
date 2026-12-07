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

function slugify(input) {
  return String(input)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96);
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function bodyArrayToHtml(paragraphs, keyPoints) {
  const blocks = (Array.isArray(paragraphs) ? paragraphs : [String(paragraphs)])
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p)}</p>`);
  if (blocks.length >= 2) {
    blocks.splice(
      1,
      0,
      `<h2>On the Ground: What Comes Next</h2>`,
      `<blockquote><p>${escapeHtml(keyPoints?.[0] || paragraphs[0])}</p></blockquote>`
    );
  }
  return blocks.join("\n");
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
    coverImage: "/mock/cards/g20-climate-compact-india-proposal-card.webp",
    status: "active",
    order: 1,
    subTags: ["Governance", "Parliament", "Diplomacy", "Elections", "Legal", "Policy"],
  },
  {
    slug: "genz",
    label: "Social Circuit",
    labelHi: "सोशल सर्किट",
    description: "Youth ideas, campus trends, gaming, creators, and stories shaping Gen Z India.",
    coverImage: "/mock/cards/genz-campus-sustainability-movement-card.webp",
    status: "active",
    order: 2,
    subTags: ["Campus", "Gaming", "Trends", "Lifestyle", "Voices", "Career"],
  },
  {
    slug: "samajik-vibe",
    label: "Samaj Central",
    labelHi: "समाज सेंट्रल",
    description: "Society, communities, public health, education, and local changemakers.",
    coverImage: "/mock/cards/genz-pushing-cleaner-greener-cities-card.webp",
    status: "active",
    order: 3,
    subTags: ["Civic Life", "Education", "People", "Mental Health", "Culture", "Travel"],
  },
  {
    slug: "hisaab-kitaab",
    label: "Hisaab Kitaab",
    labelHi: "हिसाब किताब",
    description: "Budgets, RBI policy, personal finance, markets, and jobs explained simply.",
    coverImage: "/mock/cards/index-funds-sip-wave-tier-2-cities-card.webp",
    status: "active",
    order: 4,
    subTags: ["Markets", "Budget", "Finance", "Economy", "Policy", "Jobs"],
  },
  {
    slug: "hustle",
    label: "Hustle",
    labelHi: "हसल",
    description: "Startups, side-hustles, creator businesses, gig economy, and future skills.",
    coverImage: "/mock/cards/genz-founders-building-big-india-card.webp",
    status: "active",
    order: 5,
    subTags: ["Startups", "Creators", "Side-Hustle", "Gig Economy", "Skills", "Work Culture"],
  },
  {
    slug: "virasaat",
    label: "The Desi Archive",
    labelHi: "द देसी आर्काइव",
    description:
      "Heritage monuments, living traditions, regional craft, and Indian cultural memory.",
    coverImage: "/mock/cards/konark-heritage-protection-upgrade-card.webp",
    status: "active",
    order: 6,
    subTags: ["Heritage", "Architecture", "Music", "History"],
  },
  {
    slug: "sports-zila",
    label: "Sports Zila",
    labelHi: "स्पोर्ट्स ज़िला",
    description: "Indian cricket, athletics breakthroughs, domestic leagues, and campus sports.",
    coverImage: "/mock/cards/india-clinch-thrilling-t20-series-card.webp",
    status: "active",
    order: 7,
    subTags: ["Cricket", "Athletics", "IPL", "Tournaments"],
  },
];

const EXTRA_TAGS = [
  "India",
  "Youth",
  "AI",
  "Climate",
  "Digital Privacy",
  "Startups",
  "UPI",
  "Environment",
  "Education",
  "Space Tech",
  "Monsoon",
];

const AUTHOR_PROFILES = {
  "Aanya Sharma": {
    email: "aanya@khabarbygenz.in",
    role: "editor",
    status: "active",
    authorTitle: "Editor-in-Chief",
    avatar: "/mock/authors/aanya-sharma-192.webp",
    bio: "Leads policy, governance, and youth accountability coverage from New Delhi.",
    joinedAt: "2025-01-10T09:00:00+05:30",
  },
  "Rohan Kulkarni": {
    email: "rohan@khabarbygenz.in",
    role: "editor",
    status: "active",
    authorTitle: "Startup & Economy Editor",
    avatar: "/mock/authors/rohan-kulkarni-192.webp",
    bio: "Covers Indian tech founders, Tier-2 SaaS hubs, and retail investor trends.",
    joinedAt: "2025-02-05T09:00:00+05:30",
  },
  "Kabir Gill": {
    email: "kabir@khabarbygenz.in",
    role: "author",
    status: "active",
    authorTitle: "Senior Correspondent",
    avatar: "/mock/authors/kabir-gill-192.webp",
    bio: "Reports on Indian sports, campus athletics, and youth culture across North India.",
    joinedAt: "2025-02-18T09:00:00+05:30",
  },
  "Meera Nair": {
    email: "meera@khabarbygenz.in",
    role: "author",
    status: "active",
    authorTitle: "Civic & Culture Writer",
    avatar: "/mock/authors/meera-nair-192.webp",
    bio: "Writes deep dives on urban sustainability, public mental health, and living heritage.",
    joinedAt: "2025-03-03T09:00:00+05:30",
  },
  "Devansh Mehta": {
    email: "devansh@khabarbygenz.in",
    role: "author",
    status: "active",
    authorTitle: "Legal & Markets Columnist",
    avatar: "/mock/authors/devansh-mehta-192.webp",
    bio: "Breaks down Supreme Court rulings, RBI policy shifts, and budget math.",
    joinedAt: "2025-03-12T09:00:00+05:30",
  },
  "Sana Qureshi": {
    email: "sana@khabarbygenz.in",
    role: "author",
    status: "pending",
    authorTitle: "Guest Correspondent",
    avatar: "/mock/authors/sana-qureshi-192.webp",
    bio: "Focuses on university communities, rural libraries, and digital media literacy.",
    joinedAt: "2025-04-15T09:00:00+05:30",
  },
  "Tanya Verma": {
    email: "tanya@khabarbygenz.in",
    role: "author",
    status: "inactive",
    authorTitle: "Contributor",
    avatar: "/mock/authors/tanya-verma-192.webp",
    bio: "Contributes features on Indian esports, creator monetization, and slow travel.",
    joinedAt: "2025-05-01T09:00:00+05:30",
  },
};

const ENQUIRIES_SEED = [
  {
    name: "Aarav Mehta",
    email: "aarav.mehta@example.in",
    subject: "Campus Report Collaboration from PU Chandigarh",
    message:
      "We are a student journalism collective in Chandigarh documenting municipal solar rooftops and campus mobility and would love to pitch a photo-feature.",
    category: "contribution",
    status: "new",
    receivedAt: new Date("2026-12-06T10:20:00+05:30"),
    notes: "Strong pitch — assign to Meera Nair for review.",
  },
  {
    name: "Priya Iyer",
    email: "priya.iyer@example.in",
    subject: "Press Invite: Bengaluru Deep-Tech Demo Day 2026",
    message:
      "Inviting Khabar By GenZ's Hustle desk to cover 18 university-incubated climate hardware teams presenting in Bengaluru next Friday.",
    category: "press",
    status: "in_progress",
    receivedAt: new Date("2026-12-05T16:15:00+05:30"),
    notes: "Rohan confirmed attendance.",
  },
  {
    name: "Vikramaditya Rao",
    email: "vikram.rao@example.in",
    subject: "Date Clarification in Stepwell Heritage Piece",
    message:
      "Minor historical note: the Chand Baori restoration signage notes an 8th–9th century Nikumbha attribution rather than late medieval.",
    category: "correction",
    status: "resolved",
    receivedAt: new Date("2026-12-04T11:05:00+05:30"),
    notes: "Updated caption & thanked reader.",
  },
  {
    name: "Neha Bansal",
    email: "neha.bansal@example.in",
    subject: "Summer Newsroom Fellowship Inquiry",
    message:
      "Final-year BA Mass Communication student seeking a summer investigative and video reporting fellowship with Khabar Originals.",
    category: "careers",
    status: "new",
    receivedAt: new Date("2026-12-06T08:45:00+05:30"),
    notes: "",
  },
  {
    name: "Kabir Joshi",
    email: "kabir.joshi@example.in",
    subject: "Podcast Cross-Promotion Partnership",
    message:
      "Exploring syndicating youth policy explainer snippets during college fest live broadcasts across Pune and Mumbai.",
    category: "partnership",
    status: "in_progress",
    receivedAt: new Date("2026-12-03T15:10:00+05:30"),
    notes: "Scheduled call next Tuesday.",
  },
  {
    name: "Ananya Chatterjee",
    email: "ananya.c@example.in",
    subject: "Accessibility Feedback on Hindi Dark Mode",
    message:
      "Wanted to say the bilingual toggle and quick-read layout make following parliamentary bills much easier on mobile!",
    category: "general",
    status: "resolved",
    receivedAt: new Date("2026-12-01T19:30:00+05:30"),
    notes: "Logged positive feedback.",
  },
];

async function runSeed() {
  loadEnvIfPresent();
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("MONGODB_URI is required to run db:seed.");
  }
  const explicitDb = process.env.MONGODB_DB?.trim();
  const dbName = explicitDb || extractDbName(uri);
  assertSafeDb(dbName);

  await mongoose.connect(uri, {
    dbName: explicitDb || undefined,
    serverSelectionTimeoutMS: 8000,
    connectTimeoutMS: 10000,
  });

  const db = mongoose.connection.db;
  const now = new Date();

  // 1. Upsert Categories
  for (const cat of CATEGORIES_SEED) {
    await db.collection("categories").updateOne(
      { slug: cat.slug },
      {
        $set: { ...cat, updatedAt: now },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true }
    );
  }

  // 2. Upsert Tags
  const tagSet = new Set(EXTRA_TAGS);
  for (const cat of CATEGORIES_SEED) {
    for (const sub of cat.subTags) tagSet.add(sub);
  }
  for (const tagName of tagSet) {
    const tSlug = slugify(tagName);
    await db.collection("tags").updateOne(
      { slug: tSlug },
      {
        $set: { name: tagName, slug: tSlug, updatedAt: now },
        $setOnInsert: { createdAt: now, lastUsedAt: EXTRA_TAGS.includes(tagName) ? null : now },
      },
      { upsert: true }
    );
  }

  // 3. Upsert Super Admin + Authors
  const adminEmail = (
    process.env.ADMIN_SEED_EMAIL?.trim() || "admin@khabarbygenz.in"
  ).toLowerCase();
  const envPassword = process.env.ADMIN_SEED_PASSWORD?.trim();
  const existingAdmin = await db.collection("users").findOne({ email: adminEmail });

  let generatedAdminPassword = null;
  let adminPasswordHash = existingAdmin?.passwordHash;

  if (!existingAdmin) {
    const rawPw = envPassword || crypto.randomBytes(12).toString("base64url");
    if (!envPassword) generatedAdminPassword = rawPw;
    adminPasswordHash = await bcrypt.hash(rawPw, 12);
  } else if (envPassword) {
    adminPasswordHash = await bcrypt.hash(envPassword, 12);
  }

  await db.collection("users").updateOne(
    { email: adminEmail },
    {
      $set: {
        name: "Super Admin",
        slug: "super-admin",
        email: adminEmail,
        passwordHash: adminPasswordHash,
        role: "super_admin",
        status: "active",
        authorTitle: "Super Admin",
        avatar: "/mock/authors/aanya-sharma-192.webp",
        bio: "Newsroom administrator managing Khabar By GenZ editorial workflows.",
        updatedAt: now,
      },
      $setOnInsert: { joinedAt: new Date("2025-01-01T00:00:00Z"), createdAt: now },
    },
    { upsert: true }
  );

  const defaultAuthorHash = await bcrypt.hash(
    process.env.SEED_AUTHOR_DEFAULT_PASSWORD?.trim() || "KhabarNewsroom!2026",
    12
  );
  const authorIdByName = new Map();

  for (const [name, profile] of Object.entries(AUTHOR_PROFILES)) {
    const aSlug = slugify(name);
    await db.collection("users").updateOne(
      { email: profile.email },
      {
        $set: {
          name,
          slug: aSlug,
          email: profile.email,
          role: profile.role,
          status: profile.status,
          authorTitle: profile.authorTitle,
          avatar: profile.avatar,
          bio: profile.bio,
          updatedAt: now,
        },
        $setOnInsert: {
          passwordHash: defaultAuthorHash,
          joinedAt: new Date(profile.joinedAt),
          createdAt: now,
        },
      },
      { upsert: true }
    );
    const saved = await db
      .collection("users")
      .findOne({ email: profile.email }, { projection: { _id: 1 } });
    authorIdByName.set(name, saved._id);
  }

  const fallbackAuthor = await db
    .collection("users")
    .findOne({ email: adminEmail }, { projection: { _id: 1 } });

  // 4. Migrate Mock Articles + CMS Workflow Samples (2 drafts, 1 scheduled)
  const rawArticles = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "src", "data", "mock", "articles.json"), "utf8")
  );

  const extraEditorialArticles = [
    {
      id: "art-draft-01",
      slug: "draft-tier2-ev-charging-corridors-report",
      title: "Draft: Mapping India's Highway EV Fast-Charging Bottlenecks",
      titleHi: "ड्राफ्ट: भारत के हाईवे ईवी फास्ट-चार्जिंग नेटवर्क की पड़ताल",
      excerpt:
        "Preliminary field data from 14 national highway corridors reveals uptime gaps and tariff disparities for young intercity EV drivers.",
      body: [
        "Field logs gathered by student volunteers along NH-44 and the Mumbai-Pune Expressway highlight sharp differences between app-listed charger availability and real plug-in uptime.",
        "Operators cite transformer approval delays at state utilities as the single biggest hurdle for rapid station rollouts.",
      ],
      category: "hisaab-kitaab",
      tag: "Economy",
      author: { name: "Rohan Kulkarni" },
      readTimeMinutes: 4,
      publishedAt: null,
      heroImage: {
        src: "/mock/articles/green-growth-india-sustainable-economy-hero.webp",
        alt: "Wind turbines and renewable energy grid across sunset skyline",
        focalPoint: { x: 50, y: 45 },
      },
      thumbnail: {
        src: "/mock/cards/green-growth-india-sustainable-economy-card.webp",
        alt: "Renewable energy windmills against sunset horizon",
      },
      isFeatured: false,
      featuredOrder: 0,
      status: "draft",
    },
    {
      id: "art-draft-02",
      slug: "draft-national-youth-sports-scholarship-tracker",
      title: "Draft: Inside District-Level Athletics Scholarships Going Unclaimed",
      excerpt:
        "State sports portals show thousands of track and field stipends stalled at Aadhaar-bank verification stages before sub-junior meets.",
      body: [
        "Coaches in Patiala, Sonipat, and Kochi point out that clunky district portal renewals often delay nutrition allowances mid-season.",
      ],
      category: "sports-zila",
      author: { name: "Kabir Gill" },
      readTimeMinutes: 3,
      publishedAt: null,
      heroImage: {
        src: "/mock/articles/indian-womens-athletics-track-breakthrough-hero.webp",
        alt: "Track athletes preparing on running lanes",
        focalPoint: { x: 50, y: 40 },
      },
      thumbnail: {
        src: "/mock/cards/india-clinch-thrilling-t20-series-card.webp",
        alt: "Indian cricket celebration on field",
      },
      isFeatured: false,
      featuredOrder: 0,
      status: "draft",
    },
    {
      id: "art-sched-01",
      slug: "scheduled-campus-ai-ethics-charter-2027",
      title: "Seven IITs Adopt Student-Drafted Campus AI Disclosure Charter",
      excerpt:
        "New academic guidelines draw clear lines between research assistance, citation transparency, and exam integrity ahead of spring semester.",
      body: [
        "Student senates and engineering faculty jointly drafted the shared charter after six months of town halls across campuses.",
      ],
      category: "genz",
      tag: "Campus",
      author: { name: "Meera Nair" },
      readTimeMinutes: 5,
      publishedAt: null,
      scheduledAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
      heroImage: {
        src: "/mock/articles/genz-campus-sustainability-movement-hero.webp",
        alt: "University campus green courtyard",
        focalPoint: { x: 50, y: 45 },
      },
      thumbnail: {
        src: "/mock/cards/genz-campus-sustainability-movement-card.webp",
        alt: "Students collaborating on university campus",
      },
      isFeatured: false,
      featuredOrder: 0,
      status: "scheduled",
    },
  ];

  const allSeedArticles = [...rawArticles, ...extraEditorialArticles];
  for (let i = 0; i < allSeedArticles.length; i++) {
    const a = allSeedArticles[i];
    const authorName = a.author?.name || "Aanya Sharma";
    const authorId = authorIdByName.get(authorName) || fallbackAuthor._id;
    const tagsList = Array.from(
      new Set([a.tag, a.category === "politiq" ? "Policy" : null, "India", "Youth"].filter(Boolean))
    );
    const keyPoints = [
      a.excerpt,
      Array.isArray(a.body) && a.body[1] ? a.body[1] : `Key insights from our ${a.category} desk.`,
    ];
    const htmlBody = Array.isArray(a.body) ? bodyArrayToHtml(a.body, keyPoints) : String(a.body);

    const status = a.status || "published";
    const pubDate = a.publishedAt ? new Date(a.publishedAt) : null;
    const schedDate = a.scheduledAt ? new Date(a.scheduledAt) : null;

    await db.collection("articles").updateOne(
      { slug: a.slug },
      {
        $set: {
          title: a.title,
          titleHi: a.titleHi || undefined,
          titleHighlight: a.titleHighlight || undefined,
          titleHighlightHi: a.titleHighlightHi || undefined,
          slug: a.slug,
          excerpt: a.excerpt,
          excerptHi: a.excerptHi || undefined,
          body: htmlBody,
          keyPoints,
          category: a.category,
          tag: a.tag || undefined,
          tagHi: a.tagHi || undefined,
          tags: tagsList,
          author: authorId,
          authorHi: a.authorHi || undefined,
          heroImage: {
            src: a.heroImage.src,
            alt: a.heroImage.alt,
            caption: a.heroImage.caption || a.heroImage.alt,
            credit: a.heroImage.credit || "Khabar By GenZ Desk / Commons",
            focalPoint: a.heroImage.focalPoint || { x: 50, y: 45 },
            blurDataURL: a.heroImage.blurDataURL || undefined,
          },
          thumbnail: {
            src: a.thumbnail.src,
            alt: a.thumbnail.alt,
            blurDataURL: a.thumbnail.blurDataURL || undefined,
          },
          status,
          publishedAt: pubDate,
          scheduledAt: schedDate,
          isFeatured: Boolean(a.isFeatured),
          featuredOrder: a.featuredOrder ?? 0,
          latestOrder: a.latestOrder ?? null,
          readTimeMinutes: a.readTimeMinutes || 5,
          seo: {
            title: a.title,
            description: a.excerpt,
            ogImage: a.heroImage.src,
          },
          updatedAt: now,
        },
        $setOnInsert: {
          views: status === "published" ? 1200 + (((allSeedArticles.length - i) * 185) % 4200) : 0,
          likes: status === "published" ? 42 + ((i * 11) % 190) : 0,
          shares: status === "published" ? 14 + ((i * 5) % 85) : 0,
          createdAt: pubDate || now,
        },
      },
      { upsert: true }
    );
  }

  // 5. Seed Shows & Videos
  const rawShows = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "src", "data", "mock", "shows.json"), "utf8")
  );
  for (const s of rawShows) {
    await db
      .collection("shows")
      .updateOne(
        { slug: s.slug },
        { $set: { ...s, updatedAt: now }, $setOnInsert: { createdAt: now } },
        { upsert: true }
      );
  }

  const rawVideos = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "src", "data", "mock", "videos.json"), "utf8")
  );
  for (let i = 0; i < rawVideos.length; i++) {
    const v = rawVideos[i];
    await db
      .collection("videos")
      .updateOne(
        { slug: v.slug },
        { $set: { ...v, order: i + 1, updatedAt: now }, $setOnInsert: { createdAt: now } },
        { upsert: true }
      );
  }

  // 6. Seed Enquiries (idempotent by email + subject)
  for (const enq of ENQUIRIES_SEED) {
    await db
      .collection("enquiries")
      .updateOne(
        { email: enq.email, subject: enq.subject },
        { $set: { updatedAt: now }, $setOnInsert: { ...enq, createdAt: enq.receivedAt } },
        { upsert: true }
      );
  }

  // 7. Default Site Settings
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
          defaultSeo: {
            title: "Khabar By GenZ — Youth-First Indian News & Culture",
            description:
              "Independent youth journalism covering Indian politics, startups, social change, personal finance, heritage, and sports.",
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

  // Print summary counts cleanly
  const counts = {
    categories: await db.collection("categories").countDocuments(),
    tags: await db.collection("tags").countDocuments(),
    users: await db.collection("users").countDocuments(),
    articles: await db.collection("articles").countDocuments(),
    shows: await db.collection("shows").countDocuments(),
    videos: await db.collection("videos").countDocuments(),
    enquiries: await db.collection("enquiries").countDocuments(),
    settings: await db.collection("settings").countDocuments(),
  };

  console.log(`Seeded database "${mongoose.connection.name}" cleanly:`, JSON.stringify(counts));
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
