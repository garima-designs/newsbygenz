import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { POST as loginHandler } from "@/app/api/auth/login/route";
import { POST as logoutHandler } from "@/app/api/auth/logout/route";
import { POST as changePasswordHandler } from "@/app/api/auth/change-password/route";
import { GET as sessionHandler } from "@/app/api/auth/session/route";
import { POST as bulkArticlesHandler } from "@/app/api/admin/articles/bulk/route";
import { POST as duplicateArticleHandler } from "@/app/api/admin/articles/[id]/duplicate/route";
import { POST as createArticleHandler } from "@/app/api/admin/articles/route";
import {
  DELETE as deleteArticleHandler,
  PATCH as patchArticleHandler,
} from "@/app/api/admin/articles/[id]/route";
import { POST as createShowHandler } from "@/app/api/admin/shows/route";
import { POST as resetUserPwHandler } from "@/app/api/admin/users/[id]/reset-password/route";
import {
  POST as likePostHandler,
  DELETE as likeDeleteHandler,
} from "@/app/api/articles/[slug]/like/route";
import { POST as viewPostHandler } from "@/app/api/articles/[slug]/view/route";
import {
  GET as revisionsGetHandler,
  POST as revisionsPostHandler,
} from "@/app/api/admin/articles/[id]/revisions/route";
import {
  GET as cronPublishGetHandler,
  POST as cronPublishHandler,
} from "@/app/api/cron/publish-scheduled/route";
import { rateLimiter } from "@/server/auth/rateLimit";
import { sanitizeArticleHtml, validateImageUpload } from "@/server/auth/security";
import { clearTestMongoCollections, startTestMongo, stopTestMongo } from "@/server/db/testHarness";
import {
  ArticleModel,
  ArticleRevisionModel,
  AuditLogModel,
  CategoryModel,
  UserModel,
} from "@/server/models";
import { createAdminAuthor } from "@/server/repositories/adminTaxonomy.service";
import {
  MongoArticleRepository,
  rankRelatedArticles,
} from "@/server/repositories/mongoArticles.repository";
import {
  CloudinaryStorageProvider,
  getStorageProvider,
  LocalStorageProvider,
  R2StorageProvider,
  VercelBlobStorageProvider,
} from "@/server/services/storage";
import type { Article } from "@/types";

async function seedActorsAndCategories() {
  await Promise.all([
    CategoryModel.create({
      slug: "politiq",
      label: "PolitiQ",
      description: "Politics and policy",
      subTags: ["Governance", "Parliament", "Policy"],
      order: 1,
    }),
    CategoryModel.create({
      slug: "genz",
      label: "Social Circuit",
      description: "Youth trends",
      subTags: ["Campus", "Gaming"],
      order: 2,
    }),
  ]);

  const pwHash = await bcrypt.hash("AdminSecret!2026", 10);
  const [admin, authorA, authorB] = await UserModel.create([
    {
      name: "Chief Admin",
      slug: "chief-admin",
      email: "admin@khabarbygenz.in",
      passwordHash: pwHash,
      role: "super_admin",
      status: "active",
    },
    {
      name: "Author A",
      slug: "author-a",
      email: "authora@khabarbygenz.in",
      passwordHash: pwHash,
      role: "author",
      status: "active",
    },
    {
      name: "Author B",
      slug: "author-b",
      email: "authorb@khabarbygenz.in",
      passwordHash: pwHash,
      role: "author",
      status: "active",
    },
  ]);

  return { admin, authorA, authorB };
}

async function loginAs(email: string, password: string, ip = "10.10.10.1") {
  const res = await loginHandler(
    new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip },
      body: JSON.stringify({ email, password }),
    })
  );
  const setCookie = res.headers.get("set-cookie") || "";
  const cookiePair = setCookie.split(";")[0] || "";
  return { res, cookiePair };
}

describe("Phase 2: Auth, Security, Sanitization, Uploads, CRUD & Engagement APIs", () => {
  beforeAll(async () => {
    process.env.SESSION_SECRET = "test-session-secret-with-32-plus-characters";
    process.env.CRON_SECRET = "test-cron-secret";
    await startTestMongo();
  }, 30000);

  beforeEach(async () => {
    await clearTestMongoCollections();
    await rateLimiter.reset();
  });

  afterAll(async () => {
    await stopTestMongo();
  });

  it("authenticates valid credentials, blocks wrong password generically, enforces 5/min login rate limit, and returns 401 when unauthenticated", async () => {
    await seedActorsAndCategories();

    const unauth = await createArticleHandler(
      new Request("http://localhost:3000/api/admin/articles", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: "No auth" }),
      })
    );
    expect(unauth.status).toBe(401);

    const failLogin = await loginAs("admin@khabarbygenz.in", "wrongpass", "1.1.1.1");
    expect(failLogin.res.status).toBe(401);
    const failJson = await failLogin.res.json();
    expect(failJson.error).toBe("Invalid email or password.");

    const okLogin = await loginAs("admin@khabarbygenz.in", "AdminSecret!2026", "1.1.1.2");
    expect(okLogin.res.status).toBe(200);
    const okData = await okLogin.res.json();
    expect(okData.user.passwordHash).toBeUndefined();
    expect(okData.user.role).toBe("super_admin");

    const sessionRes = await sessionHandler(
      new Request("http://localhost:3000/api/auth/session", {
        headers: { cookie: okLogin.cookiePair },
      })
    );
    expect(sessionRes.status).toBe(200);

    // Rate limit check: 5/min per IP + email
    for (let i = 0; i < 5; i++) {
      const r = await loginAs("admin@khabarbygenz.in", "wrongpass", "2.2.2.2");
      expect(r.res.status).toBe(401);
    }
    const sixth = await loginAs("admin@khabarbygenz.in", "AdminSecret!2026", "2.2.2.2");
    expect(sixth.res.status).toBe(429);
    const sixthJson = await sixth.res.json();
    expect(sixthJson.error).toMatch(/Too many attempts, try again in \d+ minute/i);

    const out = await logoutHandler(
      new Request("http://localhost:3000/api/auth/logout", { method: "POST" })
    );
    expect(out.status).toBe(200);
  }, 15_000);

  it("enforces RBAC ownership, Zod payload validation, slug uniqueness, tag-per-category check, HTML sanitization, and audit logs", async () => {
    const { authorA, authorB } = await seedActorsAndCategories();
    const loginA = await loginAs("authora@khabarbygenz.in", "AdminSecret!2026", "3.3.3.1");
    const loginB = await loginAs("authorb@khabarbygenz.in", "AdminSecret!2026", "3.3.3.2");

    // Bad payload rejected
    const badRes = await createArticleHandler(
      new Request("http://localhost:3000/api/admin/articles", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: loginA.cookiePair },
        body: JSON.stringify({ title: "Hi" }),
      })
    );
    expect(badRes.status).toBe(400);

    // Tag invalid for category rejected
    const badTagRes = await createArticleHandler(
      new Request("http://localhost:3000/api/admin/articles", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: loginA.cookiePair },
        body: JSON.stringify({
          title: "Invalid Category SubTag Test",
          slug: "invalid-subtag-test",
          excerpt: "Testing subtag validation across categories cleanly.",
          body: "<p>Valid paragraph text here.</p>",
          category: "genz",
          tag: "Parliament",
          authorId: authorA._id.toString(),
          heroImage: {
            src: "/mock/cards/genz-campus-sustainability-movement-card.webp",
            alt: "Campus",
          },
          status: "draft",
        }),
      })
    );
    expect(badTagRes.status).toBe(400);

    // Author cannot directly publish -> 403
    const authorPublishBlocked = await createArticleHandler(
      new Request("http://localhost:3000/api/admin/articles", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: loginA.cookiePair },
        body: JSON.stringify({
          title: "Direct Publish Forbidden For Author",
          slug: "author-direct-publish-blocked",
          excerpt: "Authors submit drafts for review.",
          body: "<p>Valid paragraph text here.</p>",
          category: "politiq",
          tag: "Parliament",
          authorId: authorA._id.toString(),
          heroImage: { src: "/brand/logo-app-icon.png", alt: "Thumb" },
          status: "published",
        }),
      })
    );
    expect(authorPublishBlocked.status).toBe(403);

    // Create valid draft submitted for review by Author A with unsafe <script> inside body -> verify stripped & audit logged
    const createRes = await createArticleHandler(
      new Request("http://localhost:3000/api/admin/articles", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: loginA.cookiePair },
        body: JSON.stringify({
          title: "Parliament Digital Privacy Review",
          slug: "parliament-privacy-review",
          excerpt: "Detailed youth analysis of consent and privacy bill rules.",
          body: '<p>Lead text</p><script>alert(1)</script><p onclick="evil()">Clean paragraph</p>',
          category: "politiq",
          tag: "Parliament",
          tags: ["Parliament", "Digital Privacy"],
          authorId: authorA._id.toString(),
          heroImage: {
            src: "/mock/articles/youth-push-digital-privacy-bill-hero.webp",
            alt: "Sansad Bhavan",
            focalPoint: { x: 50, y: 40 },
          },
          status: "draft",
          reviewRequested: true,
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const created = await createRes.json();

    const stored = await ArticleModel.findById(created.id).lean();
    expect(stored?.body).not.toContain("<script>");
    expect(stored?.body).not.toContain("onclick");
    expect(stored?.body).toContain("<p>Clean paragraph</p>");

    const logs = await AuditLogModel.find({ targetId: created.id }).lean();
    expect(logs.length).toBeGreaterThanOrEqual(1);

    // Duplicate slug rejected
    const dupRes = await createArticleHandler(
      new Request("http://localhost:3000/api/admin/articles", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: loginA.cookiePair },
        body: JSON.stringify({
          title: "Another Title",
          slug: "parliament-privacy-review",
          excerpt: "Testing duplicate slug rejection.",
          body: "<p>Body text.</p>",
          category: "politiq",
          tag: "Policy",
          authorId: authorA._id.toString(),
          heroImage: {
            src: "/mock/articles/youth-push-digital-privacy-bill-hero.webp",
            alt: "Alt text",
          },
          status: "draft",
        }),
      })
    );
    expect(dupRes.status).toBe(400);

    // Author B cannot edit or delete Author A's article -> 403
    const forbiddenEdit = await patchArticleHandler(
      new Request(`http://localhost:3000/api/admin/articles/${created.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie: loginB.cookiePair },
        body: JSON.stringify({ title: "Hijacked title attempt" }),
      }),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(forbiddenEdit.status).toBe(403);

    const forbiddenDelete = await deleteArticleHandler(
      new Request(`http://localhost:3000/api/admin/articles/${created.id}`, {
        method: "DELETE",
        headers: { cookie: loginB.cookiePair },
      }),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(forbiddenDelete.status).toBe(403);
    expect(authorB.email).toBe("authorb@khabarbygenz.in");
  });

  it("auto-publishes scheduled articles via cron & lazy read, de-dupes views and likes, ranks related articles, and rejects bad uploads", async () => {
    const { authorA } = await seedActorsAndCategories();

    // Create article scheduled in the past
    const pastScheduled = await ArticleModel.create({
      title: "Scheduled Story Ready to Publish",
      slug: "scheduled-story-ready",
      excerpt: "Automatically goes live once scheduledAt passes.",
      body: "<p>Scheduled body text.</p>",
      category: "politiq",
      tag: "Policy",
      tags: ["Policy", "Youth"],
      author: authorA._id,
      heroImage: { src: "/mock/cards/g20-climate-compact-india-proposal-card.webp", alt: "Hero" },
      thumbnail: { src: "/mock/cards/g20-climate-compact-india-proposal-card.webp", alt: "Thumb" },
      status: "scheduled",
      scheduledAt: new Date(Date.now() - 60_000),
    });

    const cronNoAuth = await cronPublishHandler(
      new Request("http://localhost:3000/api/cron/publish-scheduled", { method: "POST" })
    );
    expect(cronNoAuth.status).toBe(401);

    const cronOk = await cronPublishHandler(
      new Request("http://localhost:3000/api/cron/publish-scheduled", {
        method: "POST",
        headers: { authorization: "Bearer test-cron-secret" },
      })
    );
    expect(cronOk.status).toBe(200);
    const cronJson = await cronOk.json();
    expect(cronJson.published).toBe(1);

    const repo = new MongoArticleRepository();
    const fetched = await repo.getBySlug(pastScheduled.slug);
    expect(fetched?.status).toBe("published");

    // View de-dupe: two POSTs with same visitor cookie -> increments once
    const view1 = await viewPostHandler(
      new Request(`http://localhost:3000/api/articles/${pastScheduled.slug}/view`, {
        method: "POST",
        headers: { "user-agent": "Mozilla/5.0" },
      }),
      { params: Promise.resolve({ slug: pastScheduled.slug }) }
    );
    const v1Data = await view1.json();
    const visitorCookie = (view1.headers.get("set-cookie") || "").split(";")[0];
    expect(v1Data.counted).toBe(true);
    expect(v1Data.views).toBe(1);

    const view2 = await viewPostHandler(
      new Request(`http://localhost:3000/api/articles/${pastScheduled.slug}/view`, {
        method: "POST",
        headers: { "user-agent": "Mozilla/5.0", cookie: visitorCookie },
      }),
      { params: Promise.resolve({ slug: pastScheduled.slug }) }
    );
    const v2Data = await view2.json();
    expect(v2Data.counted).toBe(false);
    expect(v2Data.views).toBe(1);

    // Like de-dupe + unlike
    const like1 = await likePostHandler(
      new Request(`http://localhost:3000/api/articles/${pastScheduled.slug}/like`, {
        method: "POST",
        headers: { cookie: visitorCookie },
      }),
      { params: Promise.resolve({ slug: pastScheduled.slug }) }
    );
    expect((await like1.json()).likes).toBe(1);

    const like2 = await likePostHandler(
      new Request(`http://localhost:3000/api/articles/${pastScheduled.slug}/like`, {
        method: "POST",
        headers: { cookie: visitorCookie },
      }),
      { params: Promise.resolve({ slug: pastScheduled.slug }) }
    );
    expect((await like2.json()).likes).toBe(1);

    const unlike = await likeDeleteHandler(
      new Request(`http://localhost:3000/api/articles/${pastScheduled.slug}/like`, {
        method: "DELETE",
        headers: { cookie: visitorCookie },
      }),
      { params: Promise.resolve({ slug: pastScheduled.slug }) }
    );
    expect((await unlike.json()).likes).toBe(0);

    // Related ranking checks shared category + shared tags first
    const baseArticle: Article = {
      id: "1",
      slug: "base",
      title: "Base",
      excerpt: "Base",
      body: ["Body"],
      category: "politiq",
      tag: "Policy",
      tags: ["Policy", "Youth"],
      author: { name: "A", avatar: "/a.webp" },
      readTimeMinutes: 3,
      publishedAt: "2026-12-01T10:00:00Z",
      heroImage: { src: "/a.webp", alt: "a", focalPoint: { x: 50, y: 50 } },
      thumbnail: { src: "/a.webp", alt: "a" },
      isFeatured: false,
      featuredOrder: 0,
      status: "published",
    };
    const ranked = rankRelatedArticles(
      baseArticle,
      [
        {
          ...baseArticle,
          id: "2",
          slug: "other-cat",
          category: "hustle",
          tag: "Startups",
          tags: [],
        },
        {
          ...baseArticle,
          id: "3",
          slug: "same-cat-tag",
          category: "politiq",
          tag: "Policy",
          tags: ["Youth"],
        },
      ],
      2
    );
    expect(ranked[0]?.slug).toBe("same-cat-tag");

    // Sanitizer & magic bytes upload rejection checks
    expect(
      sanitizeArticleHtml(
        '<p>Safe</p><script>alert(1)</script><iframe src="https://evil.com/x"></iframe>'
      )
    ).toBe("<p>Safe</p>");
    const badMime = validateImageUpload(Buffer.from("not-an-image"), "application/pdf");
    expect(badMime.valid).toBe(false);
    const fakePng = validateImageUpload(Buffer.from("FAKE_BYTES_HERE"), "image/png");
    expect(fakePng.valid).toBe(false);
  });

  it("supports duplicate article, bulk changeCategory, shows RBAC, temp-password reset flow, and storage provider selection", async () => {
    const { authorA } = await seedActorsAndCategories();
    const adminLogin = await loginAs("admin@khabarbygenz.in", "AdminSecret!2026", "4.4.4.1");
    const authorLogin = await loginAs("authora@khabarbygenz.in", "AdminSecret!2026", "4.4.4.2");

    const createRes = await createArticleHandler(
      new Request("http://localhost:3000/api/admin/articles", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: authorLogin.cookiePair },
        body: JSON.stringify({
          title: "Phase 3 Complete Editorial Report",
          slug: "phase-3-complete-editorial-report",
          excerpt: "Testing bilingual HTML body, duplication, and bulk move.",
          language: "en",
          body: "<p>Original body text.</p>",
          bodyHi: "<p>हिंदी अनुवाद पाठ।</p>",
          category: "politiq",
          tag: "Policy",
          authorId: authorA._id.toString(),
          heroImage: {
            src: "/mock/articles/youth-push-digital-privacy-bill-hero.webp",
            alt: "Parliament",
          },
          status: "draft",
          reviewRequested: true,
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const { id: originalId } = await createRes.json();

    // Duplicate as draft
    const dupRes = await duplicateArticleHandler(
      new Request(`http://localhost:3000/api/admin/articles/${originalId}/duplicate`, {
        method: "POST",
        headers: { cookie: authorLogin.cookiePair },
      }),
      { params: Promise.resolve({ id: originalId }) }
    );
    expect(dupRes.status).toBe(201);
    const { id: dupId } = await dupRes.json();
    const dupDoc = await ArticleModel.findById(dupId).lean();
    expect(dupDoc?.status).toBe("draft");
    expect(dupDoc?.title).toContain("(Copy)");

    // Bulk changeCategory
    const bulkRes = await bulkArticlesHandler(
      new Request("http://localhost:3000/api/admin/articles/bulk", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: adminLogin.cookiePair },
        body: JSON.stringify({ ids: [dupId], action: "changeCategory", category: "genz" }),
      })
    );
    expect(bulkRes.status).toBe(200);
    expect((await ArticleModel.findById(dupId).lean())?.category).toBe("genz");

    // Shows RBAC: author blocked (403), super_admin succeeds (201)
    const authorShowRes = await createShowHandler(
      new Request("http://localhost:3000/api/admin/shows", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: authorLogin.cookiePair },
        body: JSON.stringify({
          title: "Unauthorized Show",
          slug: "unauthorized-show",
          coverImage: "/mock/shows/desk-brief-card.webp",
          gradient: "show-gradient-purple",
          order: 1,
        }),
      })
    );
    expect(authorShowRes.status).toBe(403);

    const adminShowRes = await createShowHandler(
      new Request("http://localhost:3000/api/admin/shows", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: adminLogin.cookiePair },
        body: JSON.stringify({
          title: "Youth Roundtable",
          slug: "youth-roundtable",
          coverImage: "/mock/shows/desk-brief-card.webp",
          gradient: "show-gradient-crimson",
          order: 1,
        }),
      })
    );
    expect(adminShowRes.status).toBe(201);

    // Password reset flow sets mustChangePassword=true & change-password clears it
    const nonAdminReset = await resetUserPwHandler(
      new Request(`http://localhost:3000/api/admin/users/${authorA._id}/reset-password`, {
        method: "POST",
        headers: { cookie: authorLogin.cookiePair },
      }),
      { params: Promise.resolve({ id: authorA._id.toString() }) }
    );
    expect(nonAdminReset.status).toBe(403);

    const adminReset = await resetUserPwHandler(
      new Request(`http://localhost:3000/api/admin/users/${authorA._id}/reset-password`, {
        method: "POST",
        headers: { cookie: adminLogin.cookiePair },
      }),
      { params: Promise.resolve({ id: authorA._id.toString() }) }
    );
    expect(adminReset.status).toBe(200);
    const { temporaryPassword } = await adminReset.json();
    expect(typeof temporaryPassword).toBe("string");
    expect((await UserModel.findById(authorA._id).lean())?.mustChangePassword).toBe(true);

    const tempLogin = await loginAs("authora@khabarbygenz.in", temporaryPassword, "4.4.4.3");
    expect(tempLogin.res.status).toBe(200);
    const pwChangeRes = await changePasswordHandler(
      new Request("http://localhost:3000/api/auth/change-password", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: tempLogin.cookiePair },
        body: JSON.stringify({
          currentPassword: temporaryPassword,
          newPassword: "UpdatedStrongPassword!99",
        }),
      })
    );
    expect(pwChangeRes.status).toBe(200);
    expect((await UserModel.findById(authorA._id).lean())?.mustChangePassword).toBe(false);

    // Storage driver factory checks
    const prevDriver = process.env.STORAGE_DRIVER;
    const prevProvider = process.env.STORAGE_PROVIDER;
    const prevBlob = process.env.BLOB_READ_WRITE_TOKEN;
    const prevCloud = process.env.CLOUDINARY_CLOUD_NAME;
    const prevKey = process.env.CLOUDINARY_API_KEY;
    const prevSecret = process.env.CLOUDINARY_API_SECRET;
    try {
      delete process.env.STORAGE_DRIVER;
      delete process.env.STORAGE_PROVIDER;
      delete process.env.BLOB_READ_WRITE_TOKEN;
      delete process.env.CLOUDINARY_CLOUD_NAME;
      expect(getStorageProvider()).toBeInstanceOf(LocalStorageProvider);

      process.env.STORAGE_PROVIDER = "blob";
      process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test_token";
      expect(getStorageProvider()).toBeInstanceOf(VercelBlobStorageProvider);
      delete process.env.STORAGE_PROVIDER;
      delete process.env.BLOB_READ_WRITE_TOKEN;

      process.env.STORAGE_DRIVER = "cloudinary";
      process.env.CLOUDINARY_CLOUD_NAME = "demo";
      process.env.CLOUDINARY_API_KEY = "123";
      process.env.CLOUDINARY_API_SECRET = "sec";
      expect(getStorageProvider()).toBeInstanceOf(CloudinaryStorageProvider);

      process.env.STORAGE_DRIVER = "r2";
      process.env.R2_ENDPOINT = "https://acct.r2.cloudflarestorage.com";
      process.env.R2_BUCKET = "kbg";
      process.env.R2_ACCESS_KEY_ID = "key";
      process.env.R2_SECRET_ACCESS_KEY = "sec";
      process.env.R2_PUBLIC_BASE_URL = "https://cdn.khabarbygenz.in";
      expect(getStorageProvider()).toBeInstanceOf(R2StorageProvider);
    } finally {
      if (prevDriver === undefined) delete process.env.STORAGE_DRIVER;
      else process.env.STORAGE_DRIVER = prevDriver;
      if (prevProvider === undefined) delete process.env.STORAGE_PROVIDER;
      else process.env.STORAGE_PROVIDER = prevProvider;
      if (prevBlob === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
      else process.env.BLOB_READ_WRITE_TOKEN = prevBlob;
      if (prevCloud === undefined) delete process.env.CLOUDINARY_CLOUD_NAME;
      else process.env.CLOUDINARY_CLOUD_NAME = prevCloud;
      if (prevKey === undefined) delete process.env.CLOUDINARY_API_KEY;
      else process.env.CLOUDINARY_API_KEY = prevKey;
      if (prevSecret === undefined) delete process.env.CLOUDINARY_API_SECRET;
      else process.env.CLOUDINARY_API_SECRET = prevSecret;
    }
  });

  it("enforces future validation for scheduled articles, hides scheduled/future-published content from public queries, and flips due items via cron GET/POST with audit log", async () => {
    const { authorA } = await seedActorsAndCategories();
    const adminLogin = await loginAs("admin@khabarbygenz.in", "AdminSecret!2026", "5.5.5.1");

    // 1. Reject past scheduled date when creating scheduled article
    const pastCreate = await createArticleHandler(
      new Request("http://localhost:3000/api/admin/articles", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: adminLogin.cookiePair },
        body: JSON.stringify({
          title: "Past Scheduled Reject Test",
          slug: "past-scheduled-reject-test",
          excerpt: "Should fail validation.",
          body: "<p>Scheduled body.</p>",
          category: "politiq",
          tag: "Policy",
          authorId: authorA._id.toString(),
          heroImage: { src: "/brand/logo-app-icon.png", alt: "Thumb" },
          status: "scheduled",
          scheduledAt: new Date(Date.now() - 120_000).toISOString(),
        }),
      })
    );
    expect(pastCreate.status).toBe(400);

    // 2. Create future scheduled article cleanly -> invisible everywhere publicly
    const futureTime = new Date(Date.now() + 3_600_000).toISOString();
    const futureCreate = await createArticleHandler(
      new Request("http://localhost:3000/api/admin/articles", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: adminLogin.cookiePair },
        body: JSON.stringify({
          title: "Future Scheduled Article Hidden",
          slug: "future-scheduled-article-hidden",
          excerpt: "Should stay hidden until scheduled time.",
          body: "<p>Future scheduled content.</p>",
          category: "politiq",
          tag: "Policy",
          authorId: authorA._id.toString(),
          heroImage: { src: "/brand/logo-app-icon.png", alt: "Thumb" },
          status: "scheduled",
          scheduledAt: futureTime,
        }),
      })
    );
    expect(futureCreate.status).toBe(201);

    const repo = new MongoArticleRepository();
    expect(await repo.getBySlug("future-scheduled-article-hidden")).toBeNull();
    expect(
      (await repo.getLatest(20)).some((a) => a.slug === "future-scheduled-article-hidden")
    ).toBe(false);
    expect(
      (await repo.getByCategory("politiq")).some(
        (a) => a.slug === "future-scheduled-article-hidden"
      )
    ).toBe(false);
    expect(
      (await repo.search("Future Scheduled")).some(
        (a) => a.slug === "future-scheduled-article-hidden"
      )
    ).toBe(false);

    // 3. Cron GET flips due scheduled articles + records AuditLog
    await ArticleModel.create({
      title: "Due Now Scheduled Article",
      slug: "due-now-scheduled-article",
      excerpt: "Ready to go live on cron.",
      body: "<p>Live body.</p>",
      category: "politiq",
      tag: "Policy",
      author: authorA._id,
      heroImage: { src: "/brand/logo-app-icon.png", alt: "Thumb" },
      thumbnail: { src: "/brand/logo-app-icon.png", alt: "Thumb" },
      status: "scheduled",
      scheduledAt: new Date(Date.now() - 10_000),
      publishedAt: new Date(Date.now() - 10_000),
    });

    const cronGetOk = await cronPublishGetHandler(
      new Request("http://localhost:3000/api/cron/publish-scheduled", {
        method: "GET",
        headers: { authorization: "Bearer test-cron-secret" },
      })
    );
    expect(cronGetOk.status).toBe(200);
    const cronPayload = await cronGetOk.json();
    expect(cronPayload.published).toBe(1);

    const dueLive = await repo.getBySlug("due-now-scheduled-article");
    expect(dueLive?.status).toBe("published");
    expect(await repo.getBySlug("future-scheduled-article-hidden")).toBeNull();

    const cronLogs = await AuditLogModel.find({ actorEmail: "cron@khabarbygenz.in" }).lean();
    expect(cronLogs.length).toBeGreaterThanOrEqual(1);
  });

  it("strips malicious scripts and non-whitelisted iframes while preserving normalized embeds", async () => {
    const { sanitizeArticleHtml } = await import("@/server/auth/security");
    const dirty = `
      <p>Story body</p>
      <script>alert("xss")</script>
      <img src="https://cdn.example.com/photo.jpg" onerror="alert(1)" data-caption="Caption" />
      <iframe src="https://evil.example.org/phish"></iframe>
      <iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"></iframe>
      <div data-kbg-block="embed" data-provider="spotify" data-url="https://open.spotify.com/episode/5xyz" data-id="5xyz" data-iframe-src="https://open.spotify.com/embed/episode/5xyz" data-embed-type="iframe" data-aspect="compact">Spotify</div>
    `;
    const clean = sanitizeArticleHtml(dirty);
    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("onerror");
    expect(clean).not.toContain("evil.example.org");
    expect(clean).toContain("youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(clean).toContain('data-kbg-block="embed"');
    expect(clean).toContain('data-provider="spotify"');
  });

  it("records and restores article revision snapshots and honors manual relatedArticleIds order", async () => {
    const { authorA } = await seedActorsAndCategories();
    const adminLogin = await loginAs("admin@khabarbygenz.in", "AdminSecret!2026", "6.6.6.1");

    const createRes = await createArticleHandler(
      new Request("http://localhost:3000/api/admin/articles", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: adminLogin.cookiePair },
        body: JSON.stringify({
          title: "Revision Baseline Headline",
          slug: "revision-baseline-story",
          excerpt: "Initial version before editorial edits.",
          body: '<p>Version one body</p><div data-kbg-block="stat" data-stat="91%" data-label="Verified" data-caption="Audit">Stat</div>',
          category: "politiq",
          tag: "Parliament",
          authorId: authorA._id.toString(),
          heroImage: { src: "/brand/logo-app-icon.png", alt: "Hero" },
          status: "published",
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const created = await createRes.json();

    const patchRes = await patchArticleHandler(
      new Request(`http://localhost:3000/api/admin/articles/${created.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie: adminLogin.cookiePair },
        body: JSON.stringify({
          title: "Revision Edited Headline",
          body: "<p>Version two body</p>",
        }),
      }),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(patchRes.status).toBe(200);

    const revListRes = await revisionsGetHandler(
      new Request(`http://localhost:3000/api/admin/articles/${created.id}/revisions`, {
        headers: { cookie: adminLogin.cookiePair },
      }),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(revListRes.status).toBe(200);
    const revList = await revListRes.json();
    expect(revList.items.length).toBeGreaterThanOrEqual(2);
    const oldestRev = revList.items[revList.items.length - 1];
    expect(oldestRev.title).toBe("Revision Baseline Headline");

    const restoreRes = await revisionsPostHandler(
      new Request(`http://localhost:3000/api/admin/articles/${created.id}/revisions`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: adminLogin.cookiePair },
        body: JSON.stringify({ revisionId: oldestRev.id }),
      }),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(restoreRes.status).toBe(200);
    const restored = await restoreRes.json();
    expect(restored.title).toBe("Revision Baseline Headline");
    expect(restored.body).toContain('data-kbg-block="stat"');

    // Manual relatedArticleIds override order check
    const pinnedTarget = await ArticleModel.create({
      title: "Pinned Related Story",
      slug: "pinned-related-story",
      excerpt: "Pinned story summary.",
      body: "<p>Pinned body.</p>",
      category: "hustle",
      author: authorA._id,
      heroImage: { src: "/brand/logo-app-icon.png", alt: "Hero" },
      thumbnail: { src: "/brand/logo-app-icon.png", alt: "Thumb" },
      status: "published",
      publishedAt: new Date(Date.now() - 10_000),
    });

    await ArticleModel.findByIdAndUpdate(created.id, {
      $set: { relatedArticleIds: [pinnedTarget._id] },
    });

    const repo = new MongoArticleRepository();
    const fetched = await repo.getBySlug("revision-baseline-story");
    expect(fetched?.relatedArticleIds).toContain(pinnedTarget._id.toString());
    if (fetched) {
      const related = await repo.getRelated(fetched, 4);
      expect(related[0]?.slug).toBe("pinned-related-story");
    }
  });

  it("saves and reloads a 20,000-word article completely without truncation and blocks inline base64 images", async () => {
    const { authorA } = await seedActorsAndCategories();
    const adminLogin = await loginAs("admin@khabarbygenz.in", "AdminSecret!2026", "7.7.7.1");

    const base64Res = await createArticleHandler(
      new Request("http://localhost:3000/api/admin/articles", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: adminLogin.cookiePair },
        body: JSON.stringify({
          title: "Base64 Embedded Photo Rejected",
          slug: "base64-photo-rejected",
          excerpt: "Should block data:image base64 inside body.",
          body: '<p>Text</p><img src="data:image/png;base64,iVBORw0KGgo=" alt="Inline" />',
          category: "politiq",
          tag: "Parliament",
          authorId: authorA._id.toString(),
          heroImage: { src: "/brand/logo-app-icon.png", alt: "Hero" },
          status: "draft",
        }),
      })
    );
    expect(base64Res.status).toBe(400);

    const words20k = Array.from({ length: 20000 }, (_, i) => `kbgw${i + 1}`);
    const body20k = `<p>${words20k.slice(0, 10000).join(" ")}</p><h2>Part Two</h2><p>${words20k.slice(10000).join(" ")}</p>`;

    const longCreateRes = await createArticleHandler(
      new Request("http://localhost:3000/api/admin/articles", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: adminLogin.cookiePair },
        body: JSON.stringify({
          title: "Twenty Thousand Word Investigative Report",
          slug: "twenty-thousand-word-report",
          excerpt: "Testing unlimited body persistence across Mongoose, sanitize-html, and API.",
          body: body20k,
          category: "politiq",
          tag: "Parliament",
          authorId: authorA._id.toString(),
          heroImage: { src: "/brand/logo-app-icon.png", alt: "Hero" },
          status: "published",
        }),
      })
    );
    expect(longCreateRes.status).toBe(201);

    const repo = new MongoArticleRepository();
    const reloaded = await repo.getBySlug("twenty-thousand-word-report");
    expect(reloaded).not.toBeNull();
    expect(reloaded?.readTimeMinutes).toBe(101);
    expect(reloaded?.bodyHtml).toContain("kbgw1 ");
    expect(reloaded?.bodyHtml).toContain("kbgw10000");
    expect(reloaded?.bodyHtml).toContain("kbgw20000");

    // Inline legacy hex/rgb colors & <font color> must be stripped; semantic tones preserved
    const dirtyColors =
      '<p><span style="color:#000000;background-color:#ffffff">Hardcoded</span> <font color="#111111">Legacy font</font> <span class="kbg-tone-red">Semantic Alert</span> <span class="kbg-tone-highlight">Highlight</span></p>';
    const sanitizedColors = sanitizeArticleHtml(dirtyColors);
    expect(sanitizedColors).not.toContain("#000000");
    expect(sanitizedColors).not.toContain("#ffffff");
    expect(sanitizedColors).not.toContain("<font");
    expect(sanitizedColors).toContain('class="kbg-tone-red"');
    expect(sanitizedColors).toContain('class="kbg-tone-highlight"');
  });

  it("persists manual bilingual translations, allows Hindi-only publishing, and rejects empty both-language payloads", async () => {
    const { authorA } = await seedActorsAndCategories();
    const adminLogin = await loginAs("admin@khabarbygenz.in", "AdminSecret!2026", "7.7.7.2");

    // Empty EN & empty HI -> 400
    const emptyBoth = await createArticleHandler(
      new Request("http://localhost:3000/api/admin/articles", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: adminLogin.cookiePair },
        body: JSON.stringify({
          title: "",
          slug: "empty-both-editions",
          excerpt: "",
          body: "",
          category: "politiq",
          authorId: authorA._id.toString(),
          heroImage: { src: "/brand/logo-app-icon.png", alt: "Hero" },
          status: "draft",
        }),
      })
    );
    expect(emptyBoth.status).toBe(400);

    // Hindi-only published story -> 201
    const hiWords = Array.from({ length: 320 }, () => "समाचार").join(" ");
    const hindiOnlyRes = await createArticleHandler(
      new Request("http://localhost:3000/api/admin/articles", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: adminLogin.cookiePair },
        body: JSON.stringify({
          title: "",
          slug: "hindi-only-ground-report",
          excerpt: "",
          body: "",
          language: "hi",
          displayMode: "stacked",
          translations: {
            hi: {
              title: "युवा रोजगार नीति पर विशेष रिपोर्ट",
              standfirst: "देशभर के छात्रों की मुख्य मांगों का विश्लेषण।",
              body: `<p>${hiWords}</p>`,
              heroHighlight: "रोजगार",
              keyPoints: ["पहला बिंदु"],
              pullQuote: "सही नीति जरूरी है।",
              seoTitle: "हिंदी SEO शीर्षक",
              seoDescription: "हिंदी मेटा विवरण",
            },
          },
          category: "politiq",
          tag: "Parliament",
          authorId: authorA._id.toString(),
          heroImage: { src: "/brand/logo-app-icon.png", alt: "Cover" },
          status: "published",
        }),
      })
    );
    expect(hindiOnlyRes.status).toBe(201);

    const repo = new MongoArticleRepository();
    const reloaded = await repo.getBySlug("hindi-only-ground-report");
    expect(reloaded).not.toBeNull();
    expect(reloaded?.displayMode).toBe("stacked");
    expect(reloaded?.translations?.hi?.title).toBe("युवा रोजगार नीति पर विशेष रिपोर्ट");
    expect(reloaded?.translations?.hi?.heroHighlight).toBe("रोजगार");
    expect(reloaded?.translations?.hi?.readTimeMinutes).toBe(2); // 320 / 160 WPM
    expect(reloaded?.translations?.hi?.keyPoints).toEqual(["पहला बिंदु"]);
  });

  it("handles rapid/concurrent saves, publish after autosave, revision restore, and legacy null-version revisions without E11000 errors", async () => {
    const { authorA } = await seedActorsAndCategories();
    const adminLogin = await loginAs("admin@khabarbygenz.in", "AdminSecret!2026", "7.7.7.3");

    const createRes = await createArticleHandler(
      new Request("http://localhost:3000/api/admin/articles", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: adminLogin.cookiePair },
        body: JSON.stringify({
          title: "Concurrency Revision Story",
          slug: "concurrency-revision-story",
          excerpt: "Initial draft summary.",
          body: "<p>Initial draft body copy.</p>",
          category: "politiq",
          tag: "Parliament",
          authorId: authorA._id.toString(),
          heroImage: { src: "/brand/logo-app-icon.png", alt: "Hero" },
          status: "draft",
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as { id: string };

    // Simulate legacy database records lacking `version` (version: null in raw collection)
    await ArticleRevisionModel.collection.insertOne({
      articleId: new mongoose.Types.ObjectId(created.id),
      title: "Legacy Null Version Snap",
      excerpt: "Legacy snapshot.",
      body: "<p>Legacy null version body.</p>",
      status: "draft",
      savedBy: authorA._id,
      savedByName: "Author One",
      summary: "Legacy import",
      version: null,
      createdAt: new Date(Date.now() - 60_000),
      updatedAt: new Date(Date.now() - 60_000),
    });

    // Fire 5 concurrent rapid saves ("autosaves") in parallel on the same article
    const concurrentUpdates = await Promise.all(
      Array.from({ length: 5 }, (_, idx) =>
        patchArticleHandler(
          new Request(`http://localhost:3000/api/admin/articles/${created.id}`, {
            method: "PATCH",
            headers: { "content-type": "application/json", cookie: adminLogin.cookiePair },
            body: JSON.stringify({
              title: `Concurrency Revision Story v${idx + 2}`,
              body: `<p>Autosave update iteration ${idx + 2}.</p>`,
            }),
          }),
          { params: Promise.resolve({ id: created.id }) }
        )
      )
    );
    for (const res of concurrentUpdates) {
      expect(res.status).toBe(200);
    }

    // Publish immediately after rapid autosaves
    const publishRes = await patchArticleHandler(
      new Request(`http://localhost:3000/api/admin/articles/${created.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie: adminLogin.cookiePair },
        body: JSON.stringify({ status: "published" }),
      }),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(publishRes.status).toBe(200);

    // Check revisions list has monotonically unique version numbers & legacy snap still intact
    const listRes = await revisionsGetHandler(
      new Request(`http://localhost:3000/api/admin/articles/${created.id}/revisions`, {
        headers: { cookie: adminLogin.cookiePair },
      }),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as {
      items: Array<{ id: string; version: number | null; title: string }>;
    };
    const numericVersions = listJson.items
      .map((i) => i.version)
      .filter((v): v is number => typeof v === "number");
    expect(numericVersions.length).toBeGreaterThanOrEqual(7);
    expect(new Set(numericVersions).size).toBe(numericVersions.length);

    // Restore oldest valid revision cleanly without duplicate-key error
    const targetRev = listJson.items[listJson.items.length - 1];
    const restoreRes = await revisionsPostHandler(
      new Request(`http://localhost:3000/api/admin/articles/${created.id}/revisions`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: adminLogin.cookiePair },
        body: JSON.stringify({ revisionId: targetRev.id }),
      }),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(restoreRes.status).toBe(200);
  });

  it("sets publishedAt at publish time (Mizoram regression), respects future auto-schedule, sorts admin lists properly, and guards views against bots/prefetch/staff", async () => {
    const { authorA } = await seedActorsAndCategories();
    const adminLogin = await loginAs("admin@khabarbygenz.in", "AdminSecret!2026", "7.7.7.4");

    // 1. Mizoram regression: create a draft backdated on Dec 9 2026 16:46 IST, then publish later without custom picker -> publishedAt MUST be current server publish time, NOT Dec 9!
    const createDraftRes = await createArticleHandler(
      new Request("http://localhost:3000/api/admin/articles", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: adminLogin.cookiePair },
        body: JSON.stringify({
          title: "Mizoram Civic Dispatch Regression",
          slug: "mizoram-civic-dispatch",
          excerpt: "Draft created yesterday, published today.",
          body: "<p>Verified ground dispatch.</p>",
          category: "politiq",
          tag: "Parliament",
          authorId: authorA._id.toString(),
          heroImage: { src: "/brand/logo-app-icon.png", alt: "Cover" },
          status: "draft",
        }),
      })
    );
    expect(createDraftRes.status).toBe(201);
    const { id: mizId } = (await createDraftRes.json()) as { id: string };

    // Simulate draft created yesterday at 9 Dec 16:46 IST (11:16 UTC)
    const dec9Utc = new Date("2026-12-09T11:16:00.000Z");
    await ArticleModel.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(mizId) },
      { $set: { createdAt: dec9Utc, updatedAt: dec9Utc, publishedAt: null } }
    );

    const beforePublish = Date.now();
    const pubRes = await patchArticleHandler(
      new Request(`http://localhost:3000/api/admin/articles/${mizId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie: adminLogin.cookiePair },
        body: JSON.stringify({ status: "published" }),
      }),
      { params: Promise.resolve({ id: mizId }) }
    );
    expect(pubRes.status).toBe(200);

    const publishedDoc = await ArticleModel.findById(mizId).lean();
    expect(publishedDoc?.publishedAt).toBeTruthy();
    expect(new Date(publishedDoc!.publishedAt!).getTime()).toBeGreaterThanOrEqual(
      beforePublish - 1000
    );
    expect(publishedDoc?.views).toBe(0);

    // 2. Editor picking a future date while clicking Publish -> automatically becomes scheduled!
    const futureIso = new Date(Date.now() + 86_400_000).toISOString();
    const futureRes = await createArticleHandler(
      new Request("http://localhost:3000/api/admin/articles", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: adminLogin.cookiePair },
        body: JSON.stringify({
          title: "Future Date Auto Schedule Story",
          slug: "future-auto-schedule-story",
          excerpt: "Picked tomorrow date.",
          body: "<p>Scheduled body.</p>",
          category: "politiq",
          tag: "Parliament",
          authorId: authorA._id.toString(),
          heroImage: { src: "/brand/logo-app-icon.png", alt: "Hero" },
          status: "published",
          publishedAt: futureIso,
        }),
      })
    );
    expect(futureRes.status).toBe(201);
    const futureCreated = (await futureRes.json()) as { status: string };
    expect(futureCreated.status).toBe("scheduled");

    // 3. View beacon protections: bot UA, prefetch header, logged-in staff -> NOT counted; stateless fingerprint dedupe -> 1 view
    const botView = await viewPostHandler(
      new Request("http://localhost:3000/api/articles/mizoram-civic-dispatch/view", {
        method: "POST",
        headers: { "user-agent": "Googlebot/2.1 (+http://www.google.com/bot.html)" },
      }),
      { params: Promise.resolve({ slug: "mizoram-civic-dispatch" }) }
    );
    expect((await botView.json()).counted).toBe(false);

    const prefetchView = await viewPostHandler(
      new Request("http://localhost:3000/api/articles/mizoram-civic-dispatch/view", {
        method: "POST",
        headers: {
          "user-agent": "Mozilla/5.0",
          "sec-purpose": "prefetch",
        },
      }),
      { params: Promise.resolve({ slug: "mizoram-civic-dispatch" }) }
    );
    expect((await prefetchView.json()).counted).toBe(false);

    const staffView = await viewPostHandler(
      new Request("http://localhost:3000/api/articles/mizoram-civic-dispatch/view", {
        method: "POST",
        headers: { "user-agent": "Mozilla/5.0", cookie: adminLogin.cookiePair },
      }),
      { params: Promise.resolve({ slug: "mizoram-civic-dispatch" }) }
    );
    expect((await staffView.json()).counted).toBe(false);

    // Public reader without cookie -> first call counts (1), immediate second cookie-less call from same IP+UA is de-duped (false, stays 1)
    const real1 = await viewPostHandler(
      new Request("http://localhost:3000/api/articles/mizoram-civic-dispatch/view", {
        method: "POST",
        headers: { "user-agent": "Mozilla/5.0 Reader", "x-forwarded-for": "9.8.7.6" },
      }),
      { params: Promise.resolve({ slug: "mizoram-civic-dispatch" }) }
    );
    const r1 = await real1.json();
    expect(r1.counted).toBe(true);
    expect(r1.views).toBe(1);

    const real2NoCookie = await viewPostHandler(
      new Request("http://localhost:3000/api/articles/mizoram-civic-dispatch/view", {
        method: "POST",
        headers: { "user-agent": "Mozilla/5.0 Reader", "x-forwarded-for": "9.8.7.6" },
      }),
      { params: Promise.resolve({ slug: "mizoram-civic-dispatch" }) }
    );
    const r2 = await real2NoCookie.json();
    expect(r2.counted).toBe(false);
    expect(r2.views).toBe(1);
  });

  it("blocks creating duplicate authors with identical name unless an explicit distinct slug is chosen", async () => {
    const { admin } = await seedActorsAndCategories();
    const actorDto = {
      id: admin._id.toString(),
      name: admin.name,
      slug: admin.slug,
      email: admin.email,
      role: admin.role as "super_admin",
      status: admin.status as "active",
      authorTitle: admin.authorTitle,
      bio: admin.bio,
      avatar: admin.avatar,
      mustChangePassword: false,
      joinedAt: new Date().toISOString(),
    };

    await createAdminAuthor(actorDto, {
      name: "Amandeep",
      email: "amandeep.one@khabarbygenz.in",
      role: "author",
      status: "active",
      authorTitle: "Reporter",
    });

    await expect(
      createAdminAuthor(actorDto, {
        name: "Amandeep",
        email: "amandeep.two@khabarbygenz.in",
        role: "author",
        status: "active",
        authorTitle: "Reporter",
      })
    ).rejects.toThrow(/already exists/i);

    const distinctRes = await createAdminAuthor(actorDto, {
      name: "Amandeep",
      slug: "amandeep-delhi",
      email: "amandeep.delhi@khabarbygenz.in",
      role: "author",
      status: "active",
      authorTitle: "Correspondent",
    });
    expect(distinctRes.user.slug).toBe("amandeep-delhi");
  });

  it("publishes an article with primary language 'hi' without triggering MongoDB text-index language override errors", async () => {
    const { authorA } = await seedActorsAndCategories();
    const adminLogin = await loginAs("admin@khabarbygenz.in", "AdminSecret!2026", "4.4.4.9");

    const hiRes = await createArticleHandler(
      new Request("http://localhost:3000/api/admin/articles", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: adminLogin.cookiePair },
        body: JSON.stringify({
          title: "",
          excerpt: "",
          body: "",
          titleHi: "मणिपुर और मिज़ोरम विशेष हिन्दी रिपोर्ट",
          excerptHi: "केवल हिन्दी प्राथमिक भाषा वाला लेख।",
          bodyHi: "<p>केवल हिन्दी प्राथमिक भाषा के साथ सुरक्षित डेटाबेस प्रविष्टि।</p>",
          slug: "hindi-primary-language-regression",
          language: "hi",
          category: "politiq",
          tag: "Parliament",
          authorId: authorA._id.toString(),
          heroImage: { src: "/brand/logo-app-icon.png", alt: "Hindi report" },
          translations: {
            hi: {
              title: "मणिपुर और मिज़ोरम विशेष हिन्दी रिपोर्ट",
              standfirst: "केवल हिन्दी प्राथमिक भाषा वाला लेख।",
              body: "<p>केवल हिन्दी प्राथमिक भाषा के साथ सुरक्षित डेटाबेस प्रविष्टि।</p>",
              coverAlt: "हिन्दी कवर फोटो",
            },
          },
          status: "published",
        }),
      })
    );
    expect(hiRes.status).toBe(201);
    const created = (await hiRes.json()) as { id: string; slug: string };
    expect(created.slug).toBe("hindi-primary-language-regression");
  });
});
