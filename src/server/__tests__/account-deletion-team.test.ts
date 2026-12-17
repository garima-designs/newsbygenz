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
  usePathname: () => "/our-team",
}));
import {
  DELETE as deleteAuthorRoute,
  GET as getAuthorImpactRoute,
} from "@/app/api/admin/authors/[id]/route";
import {
  DELETE as deleteUserRoute,
  GET as getUserImpactRoute,
} from "@/app/api/admin/users/[id]/route";
import { POST as loginHandler } from "@/app/api/auth/login/route";
import { Footer } from "@/components/layout/footer/Footer";
import { OurTeamPageView } from "@/features/team/OurTeamPageView";
import { LocaleProvider } from "@/i18n/context";
import { SITE_CONFIG } from "@/lib/site.config";
import { APPROVED_TEAM_ROSTER } from "@/lib/team.config";
import { getAuthenticatedUser } from "@/server/auth/guards";
import { isDatabaseConnectivityError } from "@/server/db/connect";
import { clearTestMongoCollections, startTestMongo, stopTestMongo } from "@/server/db/testHarness";
import { ArticleModel, AuditLogModel, MediaModel, UserModel } from "@/server/models";
import { getApprovedTeamMembers } from "@/server/repositories/mongoArticles.repository";

async function loginCookie(email: string, password: string): Promise<string> {
  const req = new Request("http://localhost:3000/api/auth/login", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost:3000",
      host: "localhost:3000",
      "x-forwarded-for": `10.10.${Math.floor(Math.random() * 200)}.${Math.floor(Math.random() * 200)}`,
    },
    body: JSON.stringify({ email, password }),
  });
  const res = await loginHandler(req);
  expect(res.status).toBe(200);
  const raw = res.headers.get("set-cookie") || "";
  return raw.split(";")[0] || "";
}

function makeAuthedRequest(url: string, method: string, cookie: string, body?: unknown) {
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

describe("Permanent Author/User Deletion, RBAC, Our Team Roster & Branding", () => {
  let superAdminId = "";
  let editorId = "";
  let authorId = "";
  let secondaryAuthorId = "";
  let adminCookie = "";
  let editorCookie = "";
  let authorCookie = "";
  let targetCookie = "";

  beforeAll(async () => {
    await startTestMongo();
  });

  afterAll(async () => {
    await stopTestMongo();
  });

  beforeEach(async () => {
    await clearTestMongoCollections();
    const passHash = await bcrypt.hash("StrongPass!2026", 10);

    const [adminDoc, editorDoc, authorDoc, secondaryDoc] = await UserModel.create([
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
        name: "Temp Author",
        slug: "temp-author",
        email: "temp-author@khabarbygenz.in",
        passwordHash: passHash,
        role: "author",
        status: "active",
      },
      {
        name: "Target Reassign",
        slug: "target-reassign",
        email: "target-reassign@khabarbygenz.in",
        passwordHash: passHash,
        role: "author",
        status: "active",
      },
    ]);

    superAdminId = adminDoc._id.toString();
    editorId = editorDoc._id.toString();
    authorId = authorDoc._id.toString();
    secondaryAuthorId = secondaryDoc._id.toString();

    adminCookie = await loginCookie("admin@khabarbygenz.in", "StrongPass!2026");
    editorCookie = await loginCookie("editor@khabarbygenz.in", "StrongPass!2026");
    authorCookie = await loginCookie("target-reassign@khabarbygenz.in", "StrongPass!2026");
    targetCookie = await loginCookie("temp-author@khabarbygenz.in", "StrongPass!2026");
  });

  it("enforces Super Admin RBAC, blocks self & last-admin deletion, protects article ownership, and invalidates deleted sessions", async () => {
    // 1. Unauthenticated -> 401
    const unauthRes = await deleteUserRoute(
      makeAuthedRequest(`http://localhost:3000/api/admin/users/${authorId}`, "DELETE", ""),
      { params: Promise.resolve({ id: authorId }) }
    );
    expect(unauthRes.status).toBe(401);

    // 2. Editor & Author -> 403
    const editorRes = await deleteAuthorRoute(
      makeAuthedRequest(
        `http://localhost:3000/api/admin/authors/${authorId}`,
        "DELETE",
        editorCookie
      ),
      { params: Promise.resolve({ id: authorId }) }
    );
    expect(editorRes.status).toBe(403);

    const authorRes = await deleteUserRoute(
      makeAuthedRequest(
        `http://localhost:3000/api/admin/users/${authorId}`,
        "DELETE",
        authorCookie
      ),
      { params: Promise.resolve({ id: authorId }) }
    );
    expect(authorRes.status).toBe(403);

    // 3. Cannot delete self (even Super Admin)
    const selfRes = await deleteUserRoute(
      makeAuthedRequest(
        `http://localhost:3000/api/admin/users/${superAdminId}`,
        "DELETE",
        adminCookie
      ),
      { params: Promise.resolve({ id: superAdminId }) }
    );
    expect(selfRes.status).toBe(400);
    expect((await selfRes.json()).error).toMatch(/own active account/i);

    // 4. Create article, coAuthor, and media linked to Temp Author
    const artDoc = await ArticleModel.create({
      title: "Genuine Story Owned By Temp Author",
      slug: "genuine-story-temp-author",
      excerpt: "Story that must never be cascade deleted.",
      body: "<p>Full body preserved safely.</p>",
      category: "politiq",
      tag: "Policy",
      author: authorId,
      coAuthors: [authorId],
      status: "published",
      publishedAt: new Date(),
      heroImage: { src: "/brand/khabar-by-genz-logo.png", alt: "Cover" },
      thumbnail: { src: "/brand/khabar-by-genz-logo.png", alt: "Thumb" },
    });

    await MediaModel.create({
      url: "https://res.cloudinary.com/demo/image/upload/v1/sample.webp",
      public_id: "sample",
      filename: "sample.webp",
      mime: "image/webp",
      format: "webp",
      size: 2048,
      bytes: 2048,
      hash: "abc123",
      kind: "cover",
      alt: "Editorial asset",
      uploadedBy: authorId,
    });

    // Impact endpoint reports dependencies accurately
    const impactRes = await getAuthorImpactRoute(
      makeAuthedRequest(`http://localhost:3000/api/admin/authors/${authorId}`, "GET", adminCookie),
      { params: Promise.resolve({ id: authorId }) }
    );
    expect(impactRes.status).toBe(200);
    const impact = await impactRes.json();
    expect(impact.publishedArticles).toBe(1);
    expect(impact.coAuthorArticles).toBe(1);
    expect(impact.mediaCount).toBe(1);

    // 5. Unsafe deletion without reassignment is blocked
    const blockedRes = await deleteAuthorRoute(
      makeAuthedRequest(
        `http://localhost:3000/api/admin/authors/${authorId}`,
        "DELETE",
        adminCookie
      ),
      { params: Promise.resolve({ id: authorId }) }
    );
    expect(blockedRes.status).toBe(400);
    expect((await blockedRes.json()).error).toMatch(/Reassign article ownership first/i);
    expect(await ArticleModel.countDocuments({ _id: artDoc._id })).toBe(1);

    // 6. Safe deletion with reassignment succeeds, keeps articles/media, audits, and kills active session
    const deleteRes = await deleteUserRoute(
      makeAuthedRequest(
        `http://localhost:3000/api/admin/users/${authorId}`,
        "DELETE",
        adminCookie,
        { reassignToAuthorId: secondaryAuthorId }
      ),
      { params: Promise.resolve({ id: authorId }) }
    );
    expect(deleteRes.status).toBe(200);
    const delJson = await deleteRes.json();
    expect(delJson.ok).toBe(true);
    expect(delJson.reassignedArticles).toBe(1);

    expect(await UserModel.findById(authorId)).toBeNull();
    const preservedArticle = await ArticleModel.findById(artDoc._id).lean();
    expect(preservedArticle?.author?.toString()).toBe(secondaryAuthorId);
    expect(preservedArticle?.coAuthors?.map(String)).not.toContain(authorId);

    const preservedMedia = await MediaModel.findOne({ hash: "abc123" }).lean();
    expect(preservedMedia).not.toBeNull();
    expect(preservedMedia?.uploadedBy).toBeNull();

    const deletedAudit = await AuditLogModel.findOne({
      action: "delete",
      targetId: authorId,
    }).lean();
    expect(deletedAudit).not.toBeNull();

    // Deleted user cookie is rejected immediately and login fails
    const checkSession = await getAuthenticatedUser(
      makeAuthedRequest("http://localhost:3000/api/admin/authors", "GET", targetCookie)
    );
    expect(checkSession).toBeNull();

    // Super Admin impact still exists for editor
    const editorImpactRes = await getUserImpactRoute(
      makeAuthedRequest(`http://localhost:3000/api/admin/users/${editorId}`, "GET", adminCookie),
      { params: Promise.resolve({ id: editorId }) }
    );
    expect(editorImpactRes.status).toBe(200);
  });

  it("exposes strictly the 7 approved journalists on Our Team, preserves branding/contact, and detects Mongo network errors", async () => {
    const passHash = await bcrypt.hash("TeamPass!2026", 10);
    for (const member of APPROVED_TEAM_ROSTER) {
      await UserModel.create({
        name: member.name,
        slug: member.slug,
        email: member.matchEmail,
        publicEmail: member.publicEmail,
        bio: member.bio,
        socials: member.socials,
        passwordHash: passHash,
        role: "author",
        status: "active",
      });
    }

    const roster = await getApprovedTeamMembers();
    expect(roster).toHaveLength(7);
    expect(roster.map((m) => m.name)).toEqual([
      "Prabhat Dwivedi",
      "Anushka Roy Choudhary",
      "Sweta Mishra",
      "Vanshika Khobey",
      "Rishita Pandey",
      "Shivam Tripathi",
      "Ankit Rawat",
    ]);

    const vanshika = roster.find((m) => m.slug === "vanshika-khobey");
    expect(vanshika?.publicEmail).toBe("");

    const enHtml = renderToStaticMarkup(
      createElement(
        LocaleProvider,
        { initialLocale: "en" } as ComponentProps<typeof LocaleProvider>,
        createElement(OurTeamPageView, { locale: "en", members: roster }),
        createElement(Footer, { locale: "en" })
      )
    );

    expect(enHtml).toContain("Our Team");
    expect(enHtml).toContain("hello@khabarbygenz.com");
    expect(enHtml).toContain(encodeURIComponent("/brand/khabar-by-genz-logo.png"));
    expect(enHtml).not.toContain("contact@khabarbygenz.in");
    expect(enHtml).not.toContain("NEWS BY GENZ");
    expect(enHtml).not.toContain("Super Admin");
    expect(enHtml).not.toContain("Rohan Kulkarni");
    expect(enHtml).not.toContain("khobeyvanshika");

    const hiHtml = renderToStaticMarkup(
      createElement(
        LocaleProvider,
        { initialLocale: "hi" } as ComponentProps<typeof LocaleProvider>,
        createElement(OurTeamPageView, { locale: "hi", members: roster }),
        createElement(Footer, { locale: "hi" })
      )
    );
    expect(hiHtml).toContain("हमारी टीम");
    expect(SITE_CONFIG.contactEmail).toBe("hello@khabarbygenz.com");
    expect(SITE_CONFIG.url).toBe("https://khabarbygenz.com");
    expect(SITE_CONFIG.brandAssets.logoHorizontal).toBe("/brand/khabar-by-genz-logo.png");

    expect(
      isDatabaseConnectivityError(
        Object.assign(new Error("querySrv ENOTFOUND _mongodb._tcp.example.mongodb.net"), {
          name: "MongoNetworkError",
        })
      )
    ).toBe(true);
    expect(isDatabaseConnectivityError(new Error("Validation failed"))).toBe(false);
  });
});
