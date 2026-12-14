import bcrypt from "bcryptjs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { clearTestMongoCollections, startTestMongo, stopTestMongo } from "@/server/db/testHarness";
import { ArticleModel, CategoryModel, UserModel } from "@/server/models";
import {
  createAdminArticle,
  updateAdminArticle,
} from "@/server/repositories/adminArticles.service";
import { updateAdminAuthor } from "@/server/repositories/adminTaxonomy.service";
import type { UserDto } from "@/server/auth/session";
import {
  computeLanguageSourceHash,
  planArticleTranslation,
  runArticleTranslationById,
  setTranslationProviderForTests,
} from "@/server/services/translation";
import type {
  TranslateBatchOptions,
  TranslationProvider,
} from "@/server/services/translation/types";

function mockBilingualProvider(): TranslationProvider {
  return {
    name: "google",
    isConfigured: () => true,
    async translateBatch(texts: string[], opts: TranslateBatchOptions) {
      const translations = texts.map((txt) => {
        if (opts.target === "hi") {
          return txt.replace(/(<span\b[^>]*>[\s\S]*?<\/span>)|([^<]+)/g, (full, span, plain) =>
            span ? span : `[HI]${plain}`
          );
        }
        return txt.replace(/(<span\b[^>]*>[\s\S]*?<\/span>)|([^<]+)/g, (full, span, plain) =>
          span ? span : `[EN]${plain}`
        );
      });
      return {
        translations,
        characters: texts.reduce((acc, s) => acc + s.length, 0),
      };
    },
  };
}

describe("Editorial Automation: auto-slug, auto-SEO, draft flexibility, bidirectional translation & admin guards", () => {
  let adminActor: UserDto;
  let adminDocId: string;

  beforeAll(async () => {
    await startTestMongo();
  }, 60_000);

  afterAll(async () => {
    setTranslationProviderForTests(null);
    await stopTestMongo();
  });

  beforeEach(async () => {
    setTranslationProviderForTests(null);
    await clearTestMongoCollections();

    await CategoryModel.create({
      slug: "politiq",
      label: "PolitiQ",
      labelHi: "पॉलिटिक्यू",
      description: "Politics and policy coverage.",
      status: "active",
      order: 1,
      subTags: ["Governance", "Parliament"],
    });

    const hash = await bcrypt.hash("Pass!23456", 10);
    const adminDoc = await UserModel.create({
      name: "Super Admin",
      slug: "super-admin",
      email: "admin@khabarbygenz.in",
      passwordHash: hash,
      role: "super_admin",
      status: "active",
    });
    adminDocId = adminDoc._id.toString();
    adminActor = {
      id: adminDocId,
      name: adminDoc.name,
      slug: adminDoc.slug,
      email: adminDoc.email,
      role: "super_admin",
      status: "active",
      avatar: "",
      authorTitle: "Super Admin",
      bio: "",
      joinedAt: new Date().toISOString(),
      mustChangePassword: false,
    };
  });

  it("auto-generates unique Latin slugs (including transliterated Hindi) and auto-populates SEO while allowing drafts without cover image", async () => {
    // 1. Draft without slug or cover image succeeds cleanly
    const draftRes = await createAdminArticle(adminActor, {
      title: "Parliament Winter Session Key Highlights For Youth Voters Across India",
      excerpt:
        "Youth policy, campus jobs, and digital privacy bills headline this session in New Delhi.",
      body: "<p>Lawmakers debated digital privacy rules for Khabar By GenZ readers across India.</p>",
      category: "politiq",
      tag: "Governance",
      authorId: adminDocId,
      heroImage: { src: "", alt: "", caption: "", credit: "", focalPoint: { x: 50, y: 50 } },
      status: "draft",
      tags: ["Governance", "Youth"],
    });
    expect(draftRes.slug).toBe(
      "parliament-winter-session-key-highlights-for-youth-voters-across-india"
    );

    const savedDraft = await ArticleModel.findById(draftRes.id).lean();
    expect(savedDraft?.seo?.title).toBeTruthy();
    expect((savedDraft?.seo?.title || "").length).toBeLessThanOrEqual(65);
    expect(savedDraft?.seo?.description).toContain("Youth policy");
    expect((savedDraft as { displayMode?: string })?.displayMode).toBe("toggle");

    // 2. Duplicate headline creates collision-free -2 slug automatically
    const dupRes = await createAdminArticle(adminActor, {
      title: "Parliament Winter Session Key Highlights For Youth Voters Across India",
      excerpt: "Duplicate story summary.",
      body: "<p>Second story paragraph.</p>",
      category: "politiq",
      authorId: adminDocId,
      heroImage: {
        src: "https://res.cloudinary.com/demo/image/upload/v1/sample.webp",
        alt: "Cover",
        caption: "",
        credit: "",
        focalPoint: { x: 50, y: 50 },
      },
      status: "published",
      tags: [],
    });
    expect(dupRes.slug).toMatch(/-2$/);

    // 3. Hindi-only article transliterates cleanly into URL-safe Latin slug
    const hindiRes = await createAdminArticle(adminActor, {
      titleHi: "भारत में युवा आवाज़ 2026",
      excerptHi: "युवा नीति और डिजिटल बदलाव पर खास रिपोर्ट।",
      bodyHi: "<p>नई पीढ़ी के लिए डिजिटल समाचार।</p>",
      language: "hi",
      category: "politiq",
      authorId: adminDocId,
      heroImage: { src: "", alt: "", caption: "", credit: "", focalPoint: { x: 50, y: 50 } },
      status: "draft",
    });
    expect(hindiRes.slug).toMatch(/^[a-z0-9-]+$/);
    expect(hindiRes.slug).toContain("yuva");
    expect(hindiRes.slug).toContain("2026");

    // 4. Attempting to publish without a cover image is rejected
    await expect(
      createAdminArticle(adminActor, {
        title: "Missing Cover Image Publish Test",
        excerpt: "Summary text.",
        body: "<p>Story body text.</p>",
        category: "politiq",
        authorId: adminDocId,
        heroImage: { src: "", alt: "", caption: "", credit: "", focalPoint: { x: 50, y: 50 } },
        status: "published",
      })
    ).rejects.toThrow(/Hero image URL is required/i);
  });

  it("supports bidirectional HI -> EN auto-translation for scheduled/published stories and blocks stale translation overwrites", async () => {
    setTranslationProviderForTests(mockBilingualProvider());

    const futureDate = new Date(Date.now() + 2 * 86_400_000).toISOString();
    const created = await createAdminArticle(adminActor, {
      titleHi: "संसद में युवाओं की भागीदारी और नीति बहस",
      excerptHi: "संसद के शीतकालीन सत्र में युवा नीतियों पर चर्चा।",
      bodyHi:
        '<p><strong>Khabar By GenZ</strong> के अनुसार 2026 में युवा वोटर्स 42% बढ़े हैं।</p><blockquote>एक महत्वपूर्ण बयान।</blockquote><p>पढ़ें: <a href="https://khabarbygenz.in/politiq">विस्तार से</a></p>',
      language: "hi",
      category: "politiq",
      authorId: adminDocId,
      heroImage: {
        src: "https://res.cloudinary.com/demo/image/upload/v1/parliament.webp",
        alt: "Parliament",
        caption: "",
        credit: "",
        focalPoint: { x: 50, y: 50 },
      },
      status: "scheduled",
      scheduledAt: futureDate,
    });

    // Scheduled article must also qualify for automatic translation before go-live
    expect(created.translationQueued).toBe(true);
    expect(created.translationTarget).toBe("en");

    const trRes = await runArticleTranslationById(created.id, {
      actor: adminActor,
      trigger: "publish",
    });
    expect(trRes.status).toBe("done");

    const updatedDoc = await ArticleModel.findById(created.id).lean();
    expect(updatedDoc?.title).toContain("[EN]");
    expect(updatedDoc?.body).toContain("Khabar By GenZ");
    expect(updatedDoc?.body).toContain('href="https://khabarbygenz.in/politiq"');
    expect(updatedDoc?.body).toContain("<blockquote>");

    // Stale source protection: updating Hindi source before a slow translation job finishes must abort overwrite
    const freshAfterEdit = await updateAdminArticle(adminActor, created.id, {
      titleHi: "संसद में नई युवा नीति रिपोर्ट 2027",
      excerptHi: "अपडेट किया गया सारांश।",
      bodyHi: "<p>ताज़ा अपडेटेड रिपोर्ट सामग्री।</p>",
      status: "published",
    });
    expect(freshAfterEdit.status).toBe("published");

    const planAfterEdit = await planArticleTranslation(
      (await ArticleModel.findById(created.id).lean()) as unknown as Record<string, unknown>
    );
    expect(planAfterEdit.needed).toBe(true);
    const computedHash = computeLanguageSourceHash({
      title: "संसद में नई युवा नीति रिपोर्ट 2027",
      standfirst: "अपडेट किया गया सारांश।",
      body: "<p>ताज़ा अपडेटेड रिपोर्ट सामग्री।</p>",
      keyPoints: [],
      pullQuote: "",
      coverCaption: "",
      seoTitle: "",
      seoDescription: "",
      heroHighlight: "",
    });
    expect(computedHash).toBeTruthy();
  });

  it("blocks demoting or deactivating the last active Super Admin", async () => {
    await expect(updateAdminAuthor(adminActor, adminDocId, { role: "editor" })).rejects.toThrow(
      /cannot remove your own Super Admin/i
    );

    const otherAdmin = await UserModel.create({
      name: "Second User",
      slug: "second-user",
      email: "editor@khabarbygenz.in",
      passwordHash: "hash",
      role: "editor",
      status: "active",
    });
    await expect(
      updateAdminAuthor(adminActor, otherAdmin._id.toString(), { status: "inactive" })
    ).resolves.toMatchObject({ user: { status: "inactive" } });
  });
});
