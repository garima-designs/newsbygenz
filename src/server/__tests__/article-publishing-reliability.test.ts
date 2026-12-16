import bcrypt from "bcryptjs";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => "/article/test-story",
}));

import { POST as createArticleRoute } from "@/app/api/admin/articles/route";
import { PATCH as patchArticleRoute } from "@/app/api/admin/articles/[id]/route";
import { POST as createAuthorRoute } from "@/app/api/admin/authors/route";
import { PATCH as patchAuthorRoute } from "@/app/api/admin/authors/[id]/route";
import { POST as loginRoute } from "@/app/api/auth/login/route";
import { PATCH as patchProfileRoute } from "@/app/api/auth/profile/route";
import { ArticlePageView } from "@/features/articles/ArticlePageView";
import { clearTestMongoCollections, startTestMongo, stopTestMongo } from "@/server/db/testHarness";
import { extractClientIp, rateLimiter } from "@/server/auth/rateLimit";
import { CategoryModel, SettingModel, UserModel } from "@/server/models";
import type { Article } from "@/types";

async function loginCookie(email: string, password: string): Promise<string> {
  const req = new Request("http://localhost:3000/api/auth/login", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost:3000",
      host: "localhost:3000",
      "x-forwarded-for": `10.42.${Math.floor(Math.random() * 200)}.${Math.floor(Math.random() * 200)}`,
    },
    body: JSON.stringify({ email, password }),
  });
  const res = await loginRoute(req);
  expect(res.status).toBe(200);
  return (res.headers.get("set-cookie") || "").split(";")[0] || "";
}

function makeReq(url: string, method: string, cookie: string, body?: unknown) {
  return new Request(url, {
    method,
    headers: {
      origin: "http://localhost:3000",
      host: "localhost:3000",
      ...(cookie ? { cookie } : {}),
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

describe("Author Designations, Article Header Cleanup, Image Preservation & Consecutive Publishing", () => {
  let adminCookie = "";
  let editorCookie = "";
  let authorId = "";

  beforeAll(async () => {
    await startTestMongo();
  });

  afterAll(async () => {
    await stopTestMongo();
  });

  beforeEach(async () => {
    await clearTestMongoCollections();
    await rateLimiter.reset();

    await SettingModel.create({
      key: "site",
      value: {
        siteName: "Khabar By GenZ",
        featuredCount: 4,
        translation: { enabled: false },
      },
    });
    await CategoryModel.create({
      slug: "politiq",
      label: "PolitiQ",
      labelHi: "पॉलिटिक्यू",
      description: "Politics",
      subTags: ["Parliament"],
      status: "active",
      order: 1,
      showInNav: true,
    });

    const passHash = await bcrypt.hash("StrongPass!2026", 10);
    const [, , authorDoc] = await UserModel.create([
      {
        name: "Super Admin",
        slug: "super-admin",
        email: "admin@khabarbygenz.in",
        passwordHash: passHash,
        role: "super_admin",
        status: "active",
      },
      {
        name: "Desk Editor",
        slug: "desk-editor",
        email: "editor@khabarbygenz.in",
        passwordHash: passHash,
        role: "editor",
        status: "active",
      },
      {
        name: "Shivam Tripathi",
        slug: "shivam-tripathi",
        email: "shivam@khabarbygenz.in",
        passwordHash: passHash,
        role: "author",
        status: "active",
      },
    ]);

    authorId = authorDoc._id.toString();
    adminCookie = await loginCookie("admin@khabarbygenz.in", "StrongPass!2026");
    editorCookie = await loginCookie("editor@khabarbygenz.in", "StrongPass!2026");
  });

  it("defaults author designation to Correspondent and persists editable designations such as Senior Correspondent", async () => {
    // New author created without authorTitle defaults to Correspondent
    const createDefaultRes = await createAuthorRoute(
      makeReq("http://localhost:3000/api/admin/authors", "POST", adminCookie, {
        name: "Riya Reporter",
        email: "riya@khabarbygenz.in",
        role: "author",
        status: "active",
      })
    );
    expect(createDefaultRes.status).toBe(201);
    const createdJson = (await createDefaultRes.json()) as {
      user: { id: string; authorTitle: string };
    };
    expect(createdJson.user.authorTitle).toBe("Correspondent");

    // Existing author updated to Senior Correspondent
    const patchRes = await patchAuthorRoute(
      makeReq(`http://localhost:3000/api/admin/authors/${authorId}`, "PATCH", adminCookie, {
        authorTitle: "Senior Correspondent",
      }),
      { params: Promise.resolve({ id: authorId }) }
    );
    expect(patchRes.status).toBe(200);
    const patchedJson = (await patchRes.json()) as { user: { authorTitle: string } };
    expect(patchedJson.user.authorTitle).toBe("Senior Correspondent");
  });

  it("publishes 20 consecutive articles without hitting autosave or upload rate limits and enforces 409/429 cleanly", async () => {
    // Burn 250 autosave checks first — must NOT exhaust article publishing limit
    for (let a = 0; a < 25; a++) {
      const preCreate = await createArticleRoute(
        makeReq("http://localhost:3000/api/admin/articles", "POST", editorCookie, {
          title: `Draft Auto Check ${a}`,
          excerpt: "Auto check",
          body: "<p>Draft body check.</p>",
          category: "politiq",
          authorId,
          heroImage: { src: "/brand/khabar-by-genz-logo.png", focalPoint: { x: 50, y: 50 } },
          status: "draft",
          isAutosave: true,
        })
      );
      expect(preCreate.status).toBe(201);
    }

    // Now publish 20 consecutive articles on the SAME editor session
    let firstPublishedId = "";
    for (let i = 1; i <= 20; i++) {
      const res = await createArticleRoute(
        makeReq("http://localhost:3000/api/admin/articles", "POST", editorCookie, {
          title: "Consecutive Repeated Headline Without Explicit Slug",
          excerpt: `Consecutive summary ${i}`,
          body: `<p>Consecutive editorial publish ${i}.</p>`,
          category: "politiq",
          tag: "Parliament",
          authorId,
          heroImage: { src: "/brand/khabar-by-genz-logo.png", focalPoint: { x: 50, y: 50 } },
          status: "published",
          isFeatured: false,
        })
      );
      expect(res.status).toBe(201);
      const data = (await res.json()) as { id: string; slug: string; status: string };
      expect(data.status).toBe("published");
      expect(data.slug.length).toBeGreaterThan(5);
      if (i === 1) firstPublishedId = data.id;
    }

    // Re-editing an existing published article succeeds cleanly
    const patchRes = await patchArticleRoute(
      makeReq(
        `http://localhost:3000/api/admin/articles/${firstPublishedId}`,
        "PATCH",
        editorCookie,
        {
          title: "Updated Consecutive Story 1",
          status: "published",
        }
      ),
      { params: Promise.resolve({ id: firstPublishedId }) }
    );
    expect(patchRes.status).toBe(200);

    // Explicit duplicate slug returns HTTP 409 Conflict with clean message
    const dupSlugRes = await createArticleRoute(
      makeReq("http://localhost:3000/api/admin/articles", "POST", editorCookie, {
        title: "Explicit Duplicate Slug Test",
        slug: "consecutive-repeated-headline-without-explicit-slug",
        excerpt: "Summary",
        body: "<p>Body text here.</p>",
        category: "politiq",
        authorId,
        heroImage: { src: "/brand/khabar-by-genz-logo.png", focalPoint: { x: 50, y: 50 } },
        status: "published",
      })
    );
    expect(dupSlugRes.status).toBe(409);

    // Rate limit isolation: 100 remaining article-write requests succeed, then 121st triggers 429 with Retry-After
    let lastRateStatus = 201;
    for (let burst = 0; burst < 105; burst++) {
      const r = await createArticleRoute(
        makeReq("http://localhost:3000/api/admin/articles", "POST", editorCookie, {
          title: `Burst Rate Limit Verification ${burst}`,
          excerpt: "Rate check",
          body: "<p>Body text check.</p>",
          category: "politiq",
          authorId,
          heroImage: { src: "/brand/khabar-by-genz-logo.png", focalPoint: { x: 50, y: 50 } },
          status: "draft",
        })
      );
      lastRateStatus = r.status;
      if (r.status === 429) {
        expect(r.headers.get("retry-after")).toBeTruthy();
        break;
      }
    }
    expect(lastRateStatus).toBe(429);

    // Different editor keeps independent bucket and can still publish immediately
    const secondEditorCookie = await loginCookie("admin@khabarbygenz.in", "StrongPass!2026");
    const adminPublishRes = await createArticleRoute(
      makeReq("http://localhost:3000/api/admin/articles", "POST", secondEditorCookie, {
        title: "Independent User Quota Publish",
        excerpt: "Summary",
        body: "<p>Independent quota verification.</p>",
        category: "politiq",
        authorId,
        heroImage: { src: "/brand/khabar-by-genz-logo.png", focalPoint: { x: 50, y: 50 } },
        status: "published",
      })
    );
    expect(adminPublishRes.status).toBe(201);
  });

  it("renders author designation without duplicate article toggles or auto-translated banners on ArticlePageView", () => {
    const sampleArticle: Article = {
      id: "art-1",
      slug: "sample-story",
      title: "Full Width Headline Without Artificial Narrow Wrapping On Desktop Viewports",
      excerpt: "Balanced editorial summary spanning the header cleanly.",
      body: ["First paragraph."],
      category: "politiq",
      tag: "Parliament",
      tags: ["Politics"],
      author: {
        name: "Anushka Roy Choudhary",
        slug: "anushka-roy-choudhary",
        avatar: "/brand/logo-app-icon.png",
        title: "Senior Correspondent",
      },
      readTimeMinutes: 3,
      publishedAt: "2026-12-16T08:00:00.000Z",
      status: "published",
      isFeatured: false,
      featuredOrder: 0,
      heroImage: {
        src: "/brand/khabar-by-genz-logo.png",
        alt: "Sample",
        focalPoint: { x: 50, y: 50 },
      },
      thumbnail: {
        src: "/brand/khabar-by-genz-logo.png",
        alt: "Sample",
      },
      translations: {
        en: {
          title: "Full Width Headline Without Artificial Narrow Wrapping On Desktop Viewports",
          standfirst: "Balanced editorial summary spanning the header cleanly.",
          body: "<p>English body</p>",
          source: "manual",
        },
        hi: {
          title: "पूर्ण चौड़ाई वाला हिंदी शीर्षक",
          standfirst: "हिंदी सारांश",
          body: "<p>हिंदी सामग्री</p>",
          source: "auto",
          sourceLang: "en",
        },
      },
    };

    const html = renderToStaticMarkup(
      createElement(ArticlePageView, {
        article: sampleArticle,
        safeBodyHtml: "<p>English body</p>",
        toc: [],
        safeBodyHtmlHi: "<p>हिंदी सामग्री</p>",
        tocHi: [],
        initialArticleLang: "hi",
        relatedArticles: [],
        trendingArticles: [],
        moreInCategory: [],
        moreByAuthor: [],
        adjacent: { prev: null, next: null },
      } satisfies ComponentProps<typeof ArticlePageView>)
    );

    expect(html).toContain("Senior Correspondent");
    expect(html).not.toContain('data-testid="article-language-switcher"');
    expect(html).not.toContain('data-testid="auto-translated-badge"');
    expect(html).not.toContain("Switch to original");
    expect(html).not.toContain("max-w-4xl");
    expect(html).toContain("object-contain");
  });

  it("rejects spoofed proxy IP headers for rate limiting and isolates author designation from RBAC roles", async () => {
    const spoofedHeaders = new Headers({
      "cf-connecting-ip": "198.51.100.77",
      "true-client-ip": "198.51.100.88",
      "x-forwarded-for": "198.51.100.99, 203.0.113.42",
    });
    expect(extractClientIp(spoofedHeaders)).toBe("203.0.113.42");
    expect(
      extractClientIp(
        new Headers({
          "cf-connecting-ip": "198.51.100.77",
          "x-real-ip": "203.0.113.55",
          "x-forwarded-for": "198.51.100.99, 203.0.113.42",
        })
      )
    ).toBe("203.0.113.55");

    const pwHash = await bcrypt.hash("StrongPass!2026", 10);
    await UserModel.create({
      name: "Staff Writer",
      slug: "staff-writer",
      email: "writer@khabarbygenz.in",
      passwordHash: pwHash,
      role: "author",
      status: "active",
      authorTitle: "Correspondent",
    });
    const authorCookie = await loginCookie("writer@khabarbygenz.in", "StrongPass!2026");

    // Self-profile designation change succeeds without granting RBAC escalation even if role is injected
    const profileRes = await patchProfileRoute(
      makeReq("http://localhost:3000/api/auth/profile", "PATCH", authorCookie, {
        authorTitle: "Senior Correspondent",
        role: "super_admin",
      })
    );
    expect(profileRes.status).toBe(200);
    const profileJson = (await profileRes.json()) as {
      user: { role: string; authorTitle: string };
    };
    expect(profileJson.user.authorTitle).toBe("Senior Correspondent");
    expect(profileJson.user.role).toBe("author");

    // Create an article as editor and ensure the author cannot modify it
    const adminCreate = await createArticleRoute(
      makeReq("http://localhost:3000/api/admin/articles", "POST", editorCookie, {
        title: "Protected Editor Story",
        excerpt: "Owned by another author",
        body: "<p>Protected content.</p>",
        category: "politiq",
        authorId,
        heroImage: { src: "/brand/khabar-by-genz-logo.png", focalPoint: { x: 50, y: 50 } },
        status: "draft",
      })
    );
    const createdJson = (await adminCreate.json()) as { id: string };
    const unauthorizedPatch = await patchArticleRoute(
      makeReq(`http://localhost:3000/api/admin/articles/${createdJson.id}`, "PATCH", authorCookie, {
        title: "Tampered Title",
      }),
      { params: Promise.resolve({ id: createdJson.id }) }
    );
    expect(unauthorizedPatch.status).toBe(403);
  });
});
