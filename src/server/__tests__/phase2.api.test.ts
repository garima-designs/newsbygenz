import bcrypt from "bcryptjs";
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
import { POST as cronPublishHandler } from "@/app/api/cron/publish-scheduled/route";
import { rateLimiter } from "@/server/auth/rateLimit";
import { sanitizeArticleHtml, validateImageUpload } from "@/server/auth/security";
import { clearTestMongoCollections, startTestMongo, stopTestMongo } from "@/server/db/testHarness";
import { ArticleModel, AuditLogModel, CategoryModel, UserModel } from "@/server/models";
import {
  MongoArticleRepository,
  rankRelatedArticles,
} from "@/server/repositories/mongoArticles.repository";
import {
  CloudinaryStorageProvider,
  getStorageProvider,
  LocalStorageProvider,
  R2StorageProvider,
} from "@/server/services/storage";
import { MockArticleRepository } from "@/services/articles.repository";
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

    const out = await logoutHandler(
      new Request("http://localhost:3000/api/auth/logout", { method: "POST" })
    );
    expect(out.status).toBe(200);
  });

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

    // Create valid article with unsafe <script> inside body -> verify stripped & audit logged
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
          status: "published",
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

    const repo = new MongoArticleRepository(new MockArticleRepository());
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
          status: "published",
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
    const prevCloud = process.env.CLOUDINARY_CLOUD_NAME;
    const prevKey = process.env.CLOUDINARY_API_KEY;
    const prevSecret = process.env.CLOUDINARY_API_SECRET;
    try {
      delete process.env.STORAGE_DRIVER;
      delete process.env.CLOUDINARY_CLOUD_NAME;
      expect(getStorageProvider()).toBeInstanceOf(LocalStorageProvider);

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
      if (prevCloud === undefined) delete process.env.CLOUDINARY_CLOUD_NAME;
      else process.env.CLOUDINARY_CLOUD_NAME = prevCloud;
      if (prevKey === undefined) delete process.env.CLOUDINARY_API_KEY;
      else process.env.CLOUDINARY_API_KEY = prevKey;
      if (prevSecret === undefined) delete process.env.CLOUDINARY_API_SECRET;
      else process.env.CLOUDINARY_API_SECRET = prevSecret;
    }
  });
});
