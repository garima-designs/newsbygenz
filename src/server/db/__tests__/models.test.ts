import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import bcrypt from "bcryptjs";
import { assertSafeScriptDatabase, extractDbNameFromUri } from "@/server/db/connect";
import { clearTestMongoCollections, startTestMongo, stopTestMongo } from "@/server/db/testHarness";
import {
  ArticleModel,
  CategoryModel,
  EnquiryModel,
  LikeModel,
  SettingModel,
  ShowModel,
  TagModel,
  UserModel,
  VideoModel,
} from "@/server/models";

const execFileAsync = promisify(execFile);

describe("Phase 1: MongoDB connection, guards, models, indexes & idempotent seed", () => {
  let testUri = "";

  beforeAll(async () => {
    testUri = await startTestMongo();
  }, 30000);

  beforeEach(async () => {
    await clearTestMongoCollections();
  });

  afterAll(async () => {
    await stopTestMongo();
  });

  it("refuses unsafe database names lacking _dev or _test suffix", () => {
    expect(() => assertSafeScriptDatabase("khabar_genz_prod")).toThrow(
      /must end with _dev or _test/i
    );
    expect(() => assertSafeScriptDatabase("")).toThrow(/must end with _dev or _test/i);
    expect(() => assertSafeScriptDatabase("khabar_genz_dev")).not.toThrow();
    expect(() => assertSafeScriptDatabase("khabar_genz_test")).not.toThrow();
    expect(
      extractDbNameFromUri("mongodb+srv://user:pass@cluster.mongodb.net/khabar_genz_dev")
    ).toBe("khabar_genz_dev");
  });

  it("enforces unique constraints on User email, Article slug, and Like composite key", async () => {
    await Promise.all([
      UserModel.createIndexes(),
      ArticleModel.createIndexes(),
      CategoryModel.createIndexes(),
      TagModel.createIndexes(),
      LikeModel.createIndexes(),
    ]);

    const passwordHash = await bcrypt.hash("StrongPass!23", 10);
    const author = await UserModel.create({
      name: "Test Writer",
      slug: "test-writer",
      email: "writer@khabarbygenz.in",
      passwordHash,
      role: "author",
    });

    await expect(
      UserModel.create({
        name: "Dup Email",
        slug: "dup-email",
        email: "writer@khabarbygenz.in",
        passwordHash,
      })
    ).rejects.toThrow(/duplicate key/i);

    const article = await ArticleModel.create({
      title: "Sample Unique Slug Article",
      slug: "sample-unique-slug",
      excerpt: "Sample excerpt for unique slug verification.",
      body: "<p>Full body paragraph.</p>",
      category: "politiq",
      tag: "Policy",
      author: author._id,
      heroImage: {
        src: "/mock/articles/youth-push-digital-privacy-bill-hero.webp",
        alt: "Parliament photo",
        focalPoint: { x: 50, y: 45 },
      },
      thumbnail: {
        src: "/mock/cards/youth-push-digital-privacy-bill-card.webp",
        alt: "Parliament card photo",
      },
      status: "published",
      publishedAt: new Date(),
    });

    await LikeModel.create({ articleId: article._id, visitorHash: "visitor-abc" });
    await expect(
      LikeModel.create({ articleId: article._id, visitorHash: "visitor-abc" })
    ).rejects.toThrow(/duplicate key/i);
  });

  it("runs scripts/seed.mjs safely: refuses existing users without --force, preserves credentials with --force, and tests admin:reset", async () => {
    const env = {
      ...process.env,
      MONGODB_URI: testUri,
      MONGODB_DB: "khabar_genz_test",
      ADMIN_SEED_EMAIL: "admin@khabarbygenz.in",
      ADMIN_SEED_PASSWORD: "TestSeedPassword!99",
    };

    const run1 = await execFileAsync(process.execPath, ["scripts/seed.mjs"], { env });
    expect(run1.stdout).toContain('Seeded database "khabar_genz_test"');

    const count1Articles = await ArticleModel.countDocuments();
    const count1Categories = await CategoryModel.countDocuments();
    const count1Users = await UserModel.countDocuments();
    const count1Settings = await SettingModel.countDocuments();

    expect(count1Categories).toBe(7);
    expect(count1Users).toBe(1);
    expect(count1Articles).toBe(0);
    expect(count1Settings).toBeGreaterThanOrEqual(2);

    const seededAdmin = await UserModel.findOne({ email: "admin@khabarbygenz.in" })
      .select("+passwordHash")
      .lean();
    const originalHash = seededAdmin?.passwordHash;

    // Must refuse to run on DB with existing users unless --force is passed
    await expect(
      execFileAsync(process.execPath, ["scripts/seed.mjs"], {
        env: { ...env, ADMIN_SEED_PASSWORD: "AttemptOverwrite!123" },
      })
    ).rejects.toThrow(/already contains 1 user/i);

    // With --force, runs with loud warning and NEVER overwrites existing user credentials
    const run2 = await execFileAsync(process.execPath, ["scripts/seed.mjs", "--force"], {
      env: { ...env, ADMIN_SEED_PASSWORD: "AttemptOverwrite!123" },
    });
    expect(run2.stderr).toContain("WARNING:");
    expect(run2.stdout).toContain("Preserving existing credentials");

    const afterForce = await UserModel.findOne({ email: "admin@khabarbygenz.in" })
      .select("+passwordHash")
      .lean();
    expect(afterForce?.passwordHash).toBe(originalHash);

    // Verify admin:reset rejects short passwords, supports dry-run, and hashes >=12 chars with --confirm
    await expect(
      execFileAsync(process.execPath, ["scripts/admin-reset.mjs", "--confirm"], {
        env: { ...env, ADMIN_SEED_PASSWORD: "short" },
      })
    ).rejects.toThrow(/at least 12 characters/i);

    const resetDry = await execFileAsync(process.execPath, ["scripts/admin-reset.mjs"], {
      env: { ...env, ADMIN_SEED_PASSWORD: "BrandNewPassword!2026" },
    });
    expect(resetDry.stdout).toContain("DRY RUN:");
    expect(resetDry.stdout).not.toContain("BrandNewPassword!2026");

    const resetConfirm = await execFileAsync(
      process.execPath,
      ["scripts/admin-reset.mjs", "--confirm"],
      { env: { ...env, ADMIN_SEED_PASSWORD: "BrandNewPassword!2026" } }
    );
    expect(resetConfirm.stdout).toContain("Updated super_admin credentials");
    expect(resetConfirm.stdout).not.toContain("BrandNewPassword!2026");

    const afterReset = await UserModel.findOne({ email: "admin@khabarbygenz.in" })
      .select("+passwordHash")
      .lean();
    expect(await bcrypt.compare("BrandNewPassword!2026", afterReset!.passwordHash)).toBe(true);
  }, 30000);

  it("purges all demo content cleanly while keeping only Hasina article, super_admin, 7 categories, settings & referenced items", async () => {
    const env = {
      ...process.env,
      MONGODB_URI: testUri,
      MONGODB_DB: "khabar_genz_test",
      ADMIN_SEED_EMAIL: "admin@khabarbygenz.in",
      ADMIN_SEED_PASSWORD: "TestSeedPassword!99",
    };
    await execFileAsync(process.execPath, ["scripts/seed.mjs"], { env });

    const passwordHash = await bcrypt.hash("Pass123!@#", 10);
    const demoAuthor = await UserModel.create({
      name: "Demo Author",
      slug: "demo-author",
      email: "demo@khabarbygenz.in",
      passwordHash,
      role: "author",
    });

    await TagModel.create([
      { name: "Bangladesh", slug: "bangladesh" },
      { name: "DemoUnusedTag", slug: "demo-unused-tag" },
    ]);

    await ArticleModel.create([
      {
        title: "Hasina says she is ready to risk death to return to Bangladesh",
        slug: "hasina-says-she-is-ready-to-risk-death-to-return-to-bangladesh",
        excerpt: "Real article to keep.",
        body: "<p>Full body</p>",
        category: "politiq",
        tag: "Diplomacy",
        tags: ["Bangladesh"],
        author: demoAuthor._id,
        heroImage: { src: "/brand/logo-app-icon.png", alt: "Hasina" },
        thumbnail: { src: "/brand/logo-app-icon.png", alt: "Hasina" },
        status: "published",
        publishedAt: new Date(),
      },
      {
        title: "Demo Story Should Be Deleted",
        slug: "demo-story-deleted",
        excerpt: "Demo",
        body: "<p>Demo</p>",
        category: "politiq",
        author: demoAuthor._id,
        heroImage: { src: "/brand/logo-app-icon.png", alt: "Demo" },
        thumbnail: { src: "/brand/logo-app-icon.png", alt: "Demo" },
        status: "published",
        publishedAt: new Date(),
      },
    ]);

    await ShowModel.create({
      title: "Demo Show",
      slug: "demo-show",
      coverImage: "/brand/logo-app-icon.png",
      gradient: "show-gradient-purple",
      order: 1,
    });
    await VideoModel.create({
      title: "Demo Video",
      slug: "demo-video",
      tag: "Demo",
      thumbnail: "/brand/logo-app-icon.png",
      youtubeUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    });
    await EnquiryModel.create({
      name: "Sample Sender",
      email: "sample@example.com",
      subject: "Sample Tip",
      message: "Sample tip body text.",
      category: "contribution",
    });

    // Dry run leaves counts unchanged
    const dryRun = await execFileAsync(process.execPath, ["scripts/purge-demo-data.mjs"], { env });
    expect(dryRun.stdout).toContain("DRY-RUN MODE");
    expect(await ArticleModel.countDocuments()).toBe(2);

    // Confirm purge executes cleanup cleanly
    const confirmed = await execFileAsync(
      process.execPath,
      ["scripts/purge-demo-data.mjs", "--confirm"],
      { env }
    );
    expect(confirmed.stdout).toContain("Purge complete");

    const remainingArticles = await ArticleModel.find().lean();
    expect(remainingArticles).toHaveLength(1);
    expect(remainingArticles[0]?.slug).toBe(
      "hasina-says-she-is-ready-to-risk-death-to-return-to-bangladesh"
    );
    expect(await ShowModel.countDocuments()).toBe(0);
    expect(await VideoModel.countDocuments()).toBe(0);
    expect(await EnquiryModel.countDocuments()).toBe(0);
    expect(await CategoryModel.countDocuments()).toBe(7);
    expect(await TagModel.countDocuments()).toBe(1);
    expect(await UserModel.countDocuments()).toBe(2); // super_admin + referenced Hasina author
  }, 45000);
});
