import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import bcrypt from "bcryptjs";
import { assertSafeScriptDatabase, extractDbNameFromUri } from "@/server/db/connect";
import { clearTestMongoCollections, startTestMongo, stopTestMongo } from "@/server/db/testHarness";
import { ArticleModel, CategoryModel, LikeModel, TagModel, UserModel } from "@/server/models";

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

  it("runs scripts/seed.mjs twice idempotently on _test database without duplicates", async () => {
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

    expect(count1Categories).toBe(7);
    expect(count1Articles).toBeGreaterThanOrEqual(40);

    const run2 = await execFileAsync(process.execPath, ["scripts/seed.mjs"], { env });
    expect(run2.stdout).toContain('Seeded database "khabar_genz_test"');

    expect(await ArticleModel.countDocuments()).toBe(count1Articles);
    expect(await CategoryModel.countDocuments()).toBe(count1Categories);
    expect(await UserModel.countDocuments()).toBe(count1Users);
  }, 30000);
});
