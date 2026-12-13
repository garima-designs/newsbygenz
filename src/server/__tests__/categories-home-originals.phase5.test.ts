import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildHomeSectionsSequence } from "@/features/home/homeSections";
import {
  CATEGORIES,
  OFFICIAL_CATEGORY_SLUGS,
  resolveCategoryDisplayName,
} from "@/lib/categories.config";
import {
  buildYouTubeThumbnailUrl,
  extractYouTubeVideoId,
  normalizeYouTubeVideoInput,
} from "@/lib/youtube";
import { connectToDatabase } from "@/server/db/connect";
import {
  ArticleModel,
  CategoryModel,
  SettingModel,
  ShowModel,
  UserModel,
  VideoModel,
} from "@/server/models";
import { videoInputSchema } from "@/server/validation/cms.schemas";
import type { Article, CategoryConfig } from "@/types";

const execFileAsync = promisify(execFile);

function makeSampleArticle(overrides: Partial<Article> = {}): Article {
  return {
    id: overrides.id ?? "art-1",
    slug: overrides.slug ?? "sample-story",
    title: overrides.title ?? "Sample Headline",
    excerpt: overrides.excerpt ?? "Summary copy.",
    category: overrides.category ?? "politiq",
    tag: overrides.tag ?? "Parliament",
    author: { name: "Staff", avatar: "/brand/logo-app-icon.png" },
    publishedAt: "2026-12-10T10:00:00.000Z",
    readTimeMinutes: 3,
    heroImage: { src: "/brand/logo-app-icon.png", alt: "Cover", focalPoint: { x: 50, y: 50 } },
    thumbnail: { src: "/brand/logo-app-icon.png", alt: "Cover" },
    body: ["Paragraph text."],
    isFeatured: overrides.isFeatured ?? false,
    featuredOrder: overrides.featuredOrder ?? 0,
    status: overrides.status ?? "published",
    ...overrides,
  };
}

describe("Phase 5: Official Categories, Dynamic Homepage, YouTube Helpers & Purge Scripts", () => {
  let mongod: MongoMemoryServer;
  let testUri = "";
  let createdBackupDirs: string[] = [];

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create({
      instance: { dbName: "khabar_genz_test" },
    });
    testUri = mongod.getUri("khabar_genz_test");
    process.env.MONGODB_URI = testUri;
    process.env.MONGODB_DB = "khabar_genz_test";
    await connectToDatabase();
  }, 30000);

  afterAll(async () => {
    for (const dir of createdBackupDirs) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
    createdBackupDirs = [];
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  }, 15000);

  beforeEach(async () => {
    await Promise.all([
      ArticleModel.deleteMany({}),
      CategoryModel.deleteMany({}),
      ShowModel.deleteMany({}),
      VideoModel.deleteMany({}),
      SettingModel.deleteMany({}),
      UserModel.deleteMany({}),
    ]);
  });

  it("sync-categories dry-run leaves DB untouched and --confirm preserves _ids, Hindi names, article links & other categories", async () => {
    const passwordHash = await bcrypt.hash("Pass123!@#", 10);
    const admin = await UserModel.create({
      name: "Admin",
      slug: "admin-sync",
      email: "admin-sync@khabarbygenz.in",
      passwordHash,
      role: "super_admin",
    });

    const oldPolitiq = await CategoryModel.create({
      slug: "politiq",
      label: "PolitiQ",
      labelHi: "पॉलिटिक",
      description: "Politics",
      status: "active",
      order: 1,
      showInNav: true,
    });
    const oldPrivate = await CategoryModel.create({
      slug: "private-patrachar",
      label: "Private Patrachar",
      labelHi: "",
      description: "Letters",
      status: "active",
      order: 3,
      showInNav: true,
    });
    const oldZila = await CategoryModel.create({
      slug: "zila-entertainment",
      label: "Entertainment Zila",
      labelHi: "",
      description: "Cinema",
      status: "active",
      order: 5,
      showInNav: true,
    });
    const oldHustle = await CategoryModel.create({
      slug: "hustle",
      label: "Hustle",
      description: "Startups",
      status: "active",
      order: 8,
      showInNav: true,
    });

    await ArticleModel.create([
      {
        title: "Article in Private Patrachar",
        slug: "art-private",
        excerpt: "Excerpt",
        body: "<p>Body</p>",
        category: "private-patrachar",
        tag: "Letters",
        author: admin._id,
        heroImage: { src: "/brand/logo-app-icon.png", alt: "Alt" },
        thumbnail: { src: "/brand/logo-app-icon.png", alt: "Alt" },
        status: "published",
        publishedAt: new Date(),
      },
      {
        title: "Article in Hustle",
        slug: "art-hustle",
        excerpt: "Excerpt",
        body: "<p>Body</p>",
        category: "hustle",
        tag: "Startups",
        author: admin._id,
        heroImage: { src: "/brand/logo-app-icon.png", alt: "Alt" },
        thumbnail: { src: "/brand/logo-app-icon.png", alt: "Alt" },
        status: "published",
        publishedAt: new Date(),
      },
    ]);

    const env = { ...process.env, MONGODB_URI: testUri, MONGODB_DB: "khabar_genz_test" };

    // Dry-run must NOT mutate DB
    const dryRun = await execFileAsync(process.execPath, ["scripts/sync-categories.mjs"], { env });
    expect(dryRun.stdout).toContain("Dry-run complete");
    expect(await CategoryModel.countDocuments()).toBe(4);
    expect((await CategoryModel.findById(oldPrivate._id).lean())?.slug).toBe("private-patrachar");

    // Confirm without backup must refuse cleanly
    await expect(
      execFileAsync(process.execPath, ["scripts/sync-categories.mjs", "--confirm"], { env })
    ).rejects.toThrow(/db:backup/i);

    // Run real backup script (captures backups/khabar_genz_test-*)
    const backupRun = await execFileAsync(process.execPath, ["scripts/backup.mjs"], { env });
    const match = backupRun.stdout.match(/Backup written to (backups\/[^\s/]+)/);
    if (match?.[1]) {
      createdBackupDirs.push(path.join(process.cwd(), match[1]));
    }

    // Apply --confirm
    const confirmRun = await execFileAsync(
      process.execPath,
      ["scripts/sync-categories.mjs", "--confirm"],
      { env }
    );
    expect(confirmRun.stdout).toContain("Category sync applied successfully");

    const politiqAfter = await CategoryModel.findById(oldPolitiq._id).lean();
    const privateAfter = await CategoryModel.findById(oldPrivate._id).lean();
    const zilaAfter = await CategoryModel.findById(oldZila._id).lean();
    const hustleAfter = await CategoryModel.findById(oldHustle._id).lean();

    expect(politiqAfter?.labelHi).toBe("पॉलिटिक"); // preserved existing Hindi label
    expect(privateAfter?.slug).toBe("private-patrachaar");
    expect(privateAfter?.labelHi).toBe(""); // never invented Hindi label
    expect(privateAfter?.legacySlugs).toContain("private-patrachar");
    expect(zilaAfter?.slug).toBe("entertainment-zila");
    expect(zilaAfter?.legacySlugs).toContain("zila-entertainment");
    expect(hustleAfter?.showInNav).toBe(false);

    // Article in renamed category relinked; article in untouched legacy category NOT deleted or moved
    expect((await ArticleModel.findOne({ slug: "art-private" }).lean())?.category).toBe(
      "private-patrachaar"
    );
    expect((await ArticleModel.findOne({ slug: "art-hustle" }).lean())?.category).toBe("hustle");

    // All 7 official categories present in exact order
    const officialDocs = await CategoryModel.find({ slug: { $in: [...OFFICIAL_CATEGORY_SLUGS] } })
      .sort({ order: 1 })
      .lean();
    expect(officialDocs.map((d) => d.slug)).toEqual([...OFFICIAL_CATEGORY_SLUGS]);
  }, 45000);

  it("never renders raw or uppercase slugs when resolving category display names", () => {
    const dbCategories: CategoryConfig[] = [
      {
        ...CATEGORIES[4]!,
        label: "Entertainment Zila",
        labelHi: "",
      },
      {
        ...CATEGORIES[0]!,
        label: "PolitiQ",
        labelHi: "पॉलिटिक",
      },
    ];

    expect(resolveCategoryDisplayName("zila-entertainment", "en", dbCategories)).toBe(
      "Entertainment Zila"
    );
    expect(resolveCategoryDisplayName("zila-entertainment", "hi", dbCategories)).toBe(
      "Entertainment Zila"
    );
    expect(resolveCategoryDisplayName("politiq", "hi", dbCategories)).toBe("पॉलिटिक");
    expect(resolveCategoryDisplayName("hustle", "en", [])).toBe("Hustle");
  });

  it("omits empty categories/Shows/Originals on homepage and recomputes alternating tones cleanly", () => {
    const categories = CATEGORIES.map((c, idx) => ({ ...c, order: idx + 1 }));
    const result = buildHomeSectionsSequence({
      activeCategories: categories,
      categoryArticlesBySlug: {
        politiq: [makeSampleArticle({ id: "p1", category: "politiq" })],
        "social-samaaj": [],
        "private-patrachaar": [],
        "desi-archive": [makeSampleArticle({ id: "d1", category: "desi-archive" })],
        "entertainment-zila": [],
        "genz-awaaz": [],
        "geo-tea": [makeSampleArticle({ id: "g1", category: "geo-tea" })],
      },
      sectionOverrides: [],
      shows: [],
      latestArticles: [makeSampleArticle({ id: "l1" })],
      videos: [],
    });

    expect(result.map((s) => s.id)).toEqual([
      "hero",
      "latest",
      "politiq",
      "desi-archive",
      "geo-tea",
    ]);

    const tones = result.filter((s) => s.type !== "hero").map((s) => s.tone);
    expect(tones).toEqual(["elevated", "base", "elevated", "base"]);
  });

  it("parses YouTube URLs/IDs, auto-builds thumbnail URLs, and rejects non-YouTube bare strings", () => {
    expect(extractYouTubeVideoId("https://youtu.be/M7lc1UVf-VE")).toBe("M7lc1UVf-VE");
    expect(extractYouTubeVideoId("https://www.youtube.com/shorts/M7lc1UVf-VE")).toBe("M7lc1UVf-VE");
    expect(extractYouTubeVideoId("M7lc1UVf-VE")).toBe("M7lc1UVf-VE");
    expect(buildYouTubeThumbnailUrl("M7lc1UVf-VE")).toBe(
      "https://i.ytimg.com/vi/M7lc1UVf-VE/hqdefault.jpg"
    );

    const normalized = normalizeYouTubeVideoInput("M7lc1UVf-VE");
    expect(normalized.url).toBe("https://www.youtube.com/watch?v=M7lc1UVf-VE");
    expect(normalized.thumbnailUrl).toBe("https://i.ytimg.com/vi/M7lc1UVf-VE/hqdefault.jpg");

    const parsed = videoInputSchema.safeParse({
      slug: "explainer-1",
      title: "Parliament Explainer",
      youtubeUrl: "M7lc1UVf-VE",
      tag: "Originals",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.thumbnail).toBe("https://i.ytimg.com/vi/M7lc1UVf-VE/hqdefault.jpg");
    }
  });

  it("purge-placeholder-content dry-run preserves DB and --confirm removes demo records without touching articles", async () => {
    const passwordHash = await bcrypt.hash("Pass123!@#", 10);
    const admin = await UserModel.create({
      name: "Admin",
      slug: "admin-purge",
      email: "admin-purge@khabarbygenz.in",
      passwordHash,
      role: "super_admin",
    });

    await ArticleModel.create({
      title: "Protected Story",
      slug: "protected-story",
      excerpt: "Keep forever",
      body: "<p>Real reporting</p>",
      category: "politiq",
      tag: "Policy",
      author: admin._id,
      heroImage: { src: "/brand/logo-app-icon.png", alt: "Alt" },
      thumbnail: { src: "/brand/logo-app-icon.png", alt: "Alt" },
      status: "published",
      publishedAt: new Date(),
    });

    await ShowModel.create([
      {
        slug: "demo-unowned-show",
        title: "Demo Show",
        coverImage: "/mock/shows/demo.webp",
        order: 1,
        createdBy: null,
      },
      {
        slug: "real-admin-show",
        title: "Admin Show",
        coverImage: "/brand/logo-app-icon.png",
        order: 2,
        createdBy: admin._id,
      },
    ]);

    await VideoModel.create([
      {
        slug: "demo-rickroll-video",
        title: "Demo Video",
        tag: "Originals",
        thumbnail: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
        youtubeUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        order: 1,
        createdBy: null,
      },
      {
        slug: "real-admin-video",
        title: "Real Original Video",
        tag: "Originals",
        thumbnail: "https://i.ytimg.com/vi/M7lc1UVf-VE/hqdefault.jpg",
        youtubeUrl: "https://www.youtube.com/watch?v=M7lc1UVf-VE",
        order: 2,
        createdBy: admin._id,
      },
    ]);

    await SettingModel.create({
      key: "site",
      value: {
        siteName: "Khabar By GenZ",
        socialLinks: {
          youtube: "https://www.youtube.com/@khabarbygenz",
          instagram: "",
        },
      },
    });

    const env = { ...process.env, MONGODB_URI: testUri, MONGODB_DB: "khabar_genz_test" };
    const dryRun = await execFileAsync(
      process.execPath,
      ["scripts/purge-placeholder-content.mjs"],
      {
        env,
      }
    );
    const dryParsed = JSON.parse(dryRun.stdout.split("\n\n")[0] || "{}");
    expect(dryParsed.mode).toBe("DRY_RUN");
    expect(dryParsed.showsMatched).toHaveLength(1);
    expect(dryParsed.videosMatched).toHaveLength(1);
    expect(await ShowModel.countDocuments()).toBe(2);

    const backupRun = await execFileAsync(process.execPath, ["scripts/backup.mjs"], { env });
    const match = backupRun.stdout.match(/Backup written to (backups\/[^\s/]+)/);
    if (match?.[1]) {
      createdBackupDirs.push(path.join(process.cwd(), match[1]));
    }

    const confirmRun = await execFileAsync(
      process.execPath,
      ["scripts/purge-placeholder-content.mjs", "--confirm"],
      { env }
    );
    const applied = JSON.parse(confirmRun.stdout);
    expect(applied.deletedShows).toBe(1);
    expect(applied.deletedVideos).toBe(1);
    expect(applied.articlesTouched).toBe(0);
    expect(await ArticleModel.countDocuments()).toBe(1);
    expect(await ShowModel.countDocuments()).toBe(1);
    expect(await VideoModel.countDocuments()).toBe(1);
    const siteAfter = await SettingModel.findOne({ key: "site" }).lean();
    expect((siteAfter?.value as { socialLinks?: { youtube?: string } })?.socialLinks?.youtube).toBe(
      ""
    );
  }, 45000);

  it("sample-videos.mjs adds and removes only isSample test videos without touching real videos or articles", async () => {
    const passwordHash = await bcrypt.hash("Pass123!@#", 10);
    const admin = await UserModel.create({
      name: "Admin",
      slug: "admin-sample-videos",
      email: "admin-sample@khabarbygenz.in",
      passwordHash,
      role: "super_admin",
    });

    await ArticleModel.create({
      title: "Protected Story",
      slug: "protected-story-sample-test",
      excerpt: "Keep forever",
      body: "<p>Real reporting</p>",
      category: "politiq",
      tag: "Policy",
      author: admin._id,
      heroImage: { src: "/brand/logo-app-icon.png", alt: "Alt" },
      thumbnail: { src: "/brand/logo-app-icon.png", alt: "Alt" },
      status: "published",
      publishedAt: new Date(),
    });

    await VideoModel.create({
      slug: "real-video-keep",
      title: "Real Newsroom Video",
      tag: "Originals",
      thumbnail: "https://i.ytimg.com/vi/M7lc1UVf-VE/hqdefault.jpg",
      youtubeUrl: "https://www.youtube.com/watch?v=M7lc1UVf-VE",
      order: 1,
      published: true,
      showOnHomepage: true,
      isSample: false,
      createdBy: admin._id,
    });

    const env = { ...process.env, MONGODB_URI: testUri, MONGODB_DB: "khabar_genz_test" };
    const urls = "https://youtu.be/aqz-KE-bpKQ,https://www.youtube.com/watch?v=ysz5S6PUM-U";

    const addDry = await execFileAsync(
      process.execPath,
      ["scripts/sample-videos.mjs", "--urls", urls],
      { env }
    );
    expect(addDry.stdout).toContain('"mode": "dry-run"');
    expect(await VideoModel.countDocuments()).toBe(1);

    const addConfirm = await execFileAsync(
      process.execPath,
      ["scripts/sample-videos.mjs", "--urls", urls, "--confirm"],
      { env }
    );
    expect(addConfirm.stdout).toContain('"appliedCount": 2');
    expect(await VideoModel.countDocuments({ isSample: true })).toBe(2);
    expect(await VideoModel.countDocuments()).toBe(3);

    const sampleDoc = await VideoModel.findOne({ slug: "sample-video-aqz-ke-bpkq" }).lean();
    expect(sampleDoc?.title).toMatch(/^\[TEST\]/);
    expect(sampleDoc?.thumbnail).toBe("https://i.ytimg.com/vi/aqz-KE-bpKQ/hqdefault.jpg");

    const removeDry = await execFileAsync(
      process.execPath,
      ["scripts/sample-videos.mjs", "--remove"],
      { env }
    );
    expect(removeDry.stdout).toContain('"matchedCount": 2');
    expect(await VideoModel.countDocuments({ isSample: true })).toBe(2);

    const removeConfirm = await execFileAsync(
      process.execPath,
      ["scripts/sample-videos.mjs", "--remove", "--confirm"],
      { env }
    );
    expect(removeConfirm.stdout).toContain('"deletedCount": 2');
    expect(await VideoModel.countDocuments({ isSample: true })).toBe(0);
    expect(await VideoModel.countDocuments({ slug: "real-video-keep" })).toBe(1);
    expect(await ArticleModel.countDocuments()).toBe(1);
  }, 45000);
});
