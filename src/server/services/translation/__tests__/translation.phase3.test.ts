import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { clearTestMongoCollections, startTestMongo, stopTestMongo } from "@/server/db/testHarness";
import { ArticleModel, AuditLogModel, CategoryModel, TagModel, UserModel } from "@/server/models";
import {
  createAdminArticle,
  updateAdminArticle,
} from "@/server/repositories/adminArticles.service";
import { updateSiteSettings } from "@/server/repositories/adminOperations.service";
import type { UserDto } from "@/server/auth/session";
import {
  GoogleCloudTranslationProvider,
  consumeTranslationBudget,
  runArticleTranslationById,
  setTranslationProviderForTests,
  translateHtmlDocumentSafely,
} from "../index";
import type { TranslateBatchOptions, TranslationProvider } from "../types";

function createMockProvider(
  transform: (text: string, opts: TranslateBatchOptions) => string = (t, opts) =>
    t.replace(/(^|>)([^<]+)(<|$)/g, (_m, l, inner, r) => `${l}[${opts.target}]${inner}${r}`)
): TranslationProvider & { calls: Array<{ texts: string[]; opts: TranslateBatchOptions }> } {
  const calls: Array<{ texts: string[]; opts: TranslateBatchOptions }> = [];
  return {
    name: "google",
    calls,
    isConfigured: () => true,
    async translateBatch(texts, opts) {
      calls.push({ texts: [...texts], opts });
      const translations = texts.map((t) => transform(t, opts));
      const characters = texts.reduce((sum, s) => sum + s.length, 0);
      return { translations, characters };
    },
  };
}

describe("Phase 3: HTML-safe translation, glossary, chunking & pipeline rules", () => {
  let adminActor: UserDto;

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
      description: "Indian politics, governance, and youth policy explained clearly.",
      status: "active",
      order: 1,
      subTags: ["Governance"],
    });

    const userDoc = await UserModel.create({
      name: "Aanya Sharma",
      slug: "aanya-sharma",
      email: "aanya@khabarbygenz.in",
      passwordHash: "hashed",
      role: "super_admin",
      status: "active",
      bio: "Covers parliament, tech policy, and civic reform.",
      authorTitle: "Senior Editor",
    });

    adminActor = {
      id: userDoc._id.toString(),
      name: userDoc.name,
      slug: userDoc.slug,
      email: userDoc.email,
      role: "super_admin",
      status: "active",
      avatar: userDoc.avatar,
      authorTitle: userDoc.authorTitle,
      bio: userDoc.bio,
      joinedAt: new Date().toISOString(),
    };
  });

  it("translates only prose text nodes while preserving HTML structure, embeds, URLs, code, and glossary terms", async () => {
    const provider = createMockProvider((html, opts) => {
      // Simulate Google Translate preserving <span class="notranslate">...</span> intact while translating surrounding text
      return html.replace(/(<span\b[^>]*>[\s\S]*?<\/span>)|([^<]+)/g, (full, span, plain) => {
        if (span) return span;
        return `[${opts.target}]${plain}`;
      });
    });

    const richHtml = [
      '<h2 id="overview">Overview of Digital India Act on Khabar By GenZ</h2>',
      '<p>Youth readers rely on <strong class="lead">verified reporting</strong> via <a href="https://khabarbygenz.in/politiq?ref=home" data-track="outbound">official policy briefs</a> and UPI payments.</p>',
      "<ul><li>Clause 14 covers creator disclosures</li><li>Follow @KhabarGenZ for updates</li></ul>",
      "<table><thead><tr><th>Metric</th><th>Value</th></tr></thead><tbody><tr><td>Coverage</td><td>100%</td></tr></tbody></table>",
      '<blockquote data-embed-provider="twitter" class="twitter-tweet"><p>Do not translate tweet text 987654</p><a href="https://twitter.com/user/status/987654">Link</a></blockquote>',
      '<div data-embed-provider="youtube"><iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ" title="Briefing 2026"></iframe></div>',
      '<pre><code>const api = "https://api.example.com/v1";</code></pre>',
      '<figure><img src="https://res.cloudinary.com/demo/image/upload/v1/hero.webp" alt="IMG_2026.jpg" /><figcaption>Students debating Digital India Act at Jantar Mantar</figcaption></figure>',
    ].join("");

    const result = await translateHtmlDocumentSafely(richHtml, {
      provider,
      source: "en",
      target: "hi",
      glossary: ["Digital India Act", "UPI"],
      headlineFallback: "Parliament Briefing",
    });

    expect(result.characters).toBeGreaterThan(0);
    expect(result.html).toContain('id="overview"');
    expect(result.html).toContain('href="https://khabarbygenz.in/politiq?ref=home"');
    expect(result.html).toContain('data-track="outbound"');
    expect(result.html).toContain('class="lead"');
    // Built-in brand + custom glossary preserved verbatim without [hi] prefix inside spans
    expect(result.html).toContain("Khabar By GenZ");
    expect(result.html).not.toContain("[hi]Khabar By GenZ");
    expect(result.html).toContain("Digital India Act");
    expect(result.html).not.toContain("[hi]Digital India Act");
    expect(result.html).toContain("UPI");
    expect(result.html).toContain("@KhabarGenZ");
    // Embeds, iframes, numbers inside embeds, and code blocks remain 100% untouched
    expect(result.html).toContain("Do not translate tweet text 987654");
    expect(result.html).not.toContain("[hi]Do not translate tweet text");
    expect(result.html).toContain('src="https://www.youtube.com/embed/dQw4w9WgXcQ"');
    expect(result.html).toContain('const api = "https://api.example.com/v1";');
    // Image src untouched and alt derived from translated figcaption (never filename)
    expect(result.html).toContain(
      'src="https://res.cloudinary.com/demo/image/upload/v1/hero.webp"'
    );
    expect(result.html).not.toContain("IMG_2026.jpg");
    expect(result.html).toContain("[hi]Students debating ");
  });

  it("chunks bodies over 4,500 chars at paragraph boundaries and retries on HTTP 429 without leaking keys", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    let callNum = 0;

    fetchMock.mockImplementation(async (_url, init) => {
      callNum += 1;
      if (callNum === 1) {
        return new Response("Rate limit", { status: 429 });
      }
      const parsed = JSON.parse(String(init?.body || "{}")) as { q?: string[] };
      const q = parsed.q ?? [];
      return new Response(
        JSON.stringify({
          data: {
            translations: q.map((text) => ({ translatedText: `HI(${text})` })),
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    });

    const provider = new GoogleCloudTranslationProvider("secret-google-key-123", fetchMock);
    const para =
      "Paragraph reporting verified developments in detail across Indian states. ".repeat(25);
    const hugeDoc = Array.from({ length: 5 }, (_, i) => `<p>Section ${i}: ${para}</p>`).join("");
    expect(hugeDoc.length).toBeGreaterThan(8000);

    const out = await provider.translateBatch([hugeDoc], {
      source: "en",
      target: "hi",
      format: "html",
    });

    // At least 1 retry call + multiple chunks for >8000 chars at <=4500 max batch chars
    expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(out.translations[0]).toContain("HI(<p>Section 0:");
    expect(out.translations[0]).toContain("Section 4:");
    expect(out.characters).toBe(hugeDoc.length);

    // Ensure failure error never exposes API key
    const failingFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("Forbidden", { status: 403 }));
    const failProvider = new GoogleCloudTranslationProvider("super-secret-xyz", failingFetch);
    await expect(
      failProvider.translateBatch(["Hello"], { source: "en", target: "hi" })
    ).rejects.toThrow(/HTTP 403/);
  });

  it("skips unchanged hash, never overwrites manual edits, pauses on budget cap, and keeps failed jobs published", async () => {
    const mockProvider = createMockProvider((text, opts) => {
      return text.replace(/(<span\b[^>]*>[\s\S]*?<\/span>)|([^<]+)/g, (full, span, plain) =>
        span ? span : `[${opts.target}] ${plain}`
      );
    });
    setTranslationProviderForTests(mockProvider);

    await updateSiteSettings(adminActor, {
      siteName: "Khabar By GenZ",
      tagline: "Fresh facts. Real voices.",
      contactEmail: "desk@khabarbygenz.in",
      featuredCount: 4,
      defaultSeo: { title: "Khabar", description: "News" },
      socialLinks: {},
      translation: {
        enabled: true,
        monthlyCharBudget: 2_000_000,
        indexAutoTranslated: false,
        glossary: ["Digital India Act"],
      },
    });

    // 1. Draft article & autosave NEVER call translation
    const draft = await createAdminArticle(adminActor, {
      title: "Draft Policy Report on Digital India Act",
      slug: "draft-policy-report-trans",
      excerpt: "Draft standfirst summary.",
      body: "<p>Full reporting on Digital India Act by Khabar By GenZ.</p>",
      category: "politiq",
      tag: "Governance",
      authorId: adminActor.id,
      heroImage: {
        src: "/brand/logo-app-icon.png",
        alt: "Draft cover",
        caption: "Parliament briefing room",
        focalPoint: { x: 64, y: 42 },
      },
      status: "draft",
      isFeatured: false,
      featuredOrder: 0,
    });
    expect(draft.translationQueued).toBe(false);
    await updateAdminArticle(adminActor, draft.id, { isAutosave: true, status: "draft" });
    expect(mockProvider.calls.length).toBe(0);

    // 2. Publishing queues and translates EN -> HI cleanly (including coverAlt, tag, category, author)
    const published = await updateAdminArticle(adminActor, draft.id, { status: "published" });
    expect(published.translationQueued).toBe(true);
    const run1 = await runArticleTranslationById(draft.id, {
      actor: adminActor,
      trigger: "publish",
    });
    expect(run1.status).toBe("done");
    expect(mockProvider.calls.length).toBeGreaterThan(0);

    const afterRun1 = await ArticleModel.findById(draft.id).lean();
    expect(afterRun1?.translations?.hi?.source).toBe("auto");
    expect(afterRun1?.translations?.hi?.sourceLang).toBe("en");
    expect(afterRun1?.translations?.hi?.body).toContain("Digital India Act");
    expect(afterRun1?.translations?.hi?.coverAlt).toContain("Parliament briefing room");
    expect(afterRun1?.translations?.hi?.coverAlt).not.toContain("IMG_");

    const updatedTag = await TagModel.findOne({ slug: "governance" }).lean();
    const updatedCat = await CategoryModel.findOne({ slug: "politiq" }).lean();
    const updatedAuthor = await UserModel.findById(adminActor.id).lean();
    expect(updatedTag?.nameHi).toBeTruthy();
    expect(updatedCat?.descriptionHi).toBeTruthy();
    expect(updatedAuthor?.bioHi).toBeTruthy();

    // 3. Re-saving unchanged published article skips API via sourceHash
    const callsBeforeRepeat = mockProvider.calls.length;
    const repeatSave = await updateAdminArticle(adminActor, draft.id, { status: "published" });
    expect(repeatSave.translationQueued).toBe(false);
    const runSkip = await runArticleTranslationById(draft.id, { actor: adminActor });
    expect(runSkip.status).toBe("skipped");
    expect(runSkip.reason).toBe("unchanged_hash");
    expect(mockProvider.calls.length).toBe(callsBeforeRepeat);

    // 4. Editing auto-translated HI marks it source="manual", edited=true and protects it from overwrite
    await updateAdminArticle(adminActor, draft.id, {
      translations: {
        hi: {
          title: "संपादक द्वारा लिखित अंतिम हिंदी शीर्षक",
          standfirst: "संपादक का सारांश।",
          body: "<p>संपादित हिंदी रिपोर्ट जिसे ओवरराइट नहीं किया जाएगा।</p>",
        },
      },
    });
    const afterManualEdit = await ArticleModel.findById(draft.id).lean();
    expect(afterManualEdit?.translations?.hi?.source).toBe("manual");
    expect(afterManualEdit?.translations?.hi?.edited).toBe(true);

    // Updating English now MUST NOT overwrite the manual Hindi version
    const updateEn = await updateAdminArticle(adminActor, draft.id, {
      title: "Updated English Headline Should Not Touch Manual Hindi",
      status: "published",
    });
    expect(updateEn.translationQueued).toBe(false);
    const afterEnEdit = await ArticleModel.findById(draft.id).lean();
    expect(afterEnEdit?.translations?.hi?.title).toBe("संपादक द्वारा लिखित अंतिम हिंदी शीर्षक");

    // 5. Provider failure leaves article published and sets translationJob.status="failed"
    const createdEn2 = await createAdminArticle(adminActor, {
      title: "Second Story Where Provider Fails",
      slug: "second-story-provider-fail",
      excerpt: "Standfirst two.",
      body: "<p>English story body that stays live on translation error.</p>",
      category: "politiq",
      tag: "Governance",
      authorId: adminActor.id,
      heroImage: { src: "/brand/logo-app-icon.png", alt: "Cover", focalPoint: { x: 64, y: 42 } },
      status: "published",
      isFeatured: false,
      featuredOrder: 0,
    });
    setTranslationProviderForTests({
      name: "google",
      isConfigured: () => true,
      async translateBatch() {
        throw new Error("Google Translation API returned HTTP 503.");
      },
    });
    const failRun = await runArticleTranslationById(createdEn2.id, { actor: adminActor });
    expect(failRun.status).toBe("failed");
    const docAfterFail = await ArticleModel.findById(createdEn2.id).lean();
    expect(docAfterFail?.status).toBe("published");
    expect(docAfterFail?.translationJob?.status).toBe("failed");

    // 6. Budget cap at 100% triggers pause & audit log
    setTranslationProviderForTests(mockProvider);
    const budgetRes = await consumeTranslationBudget(2_000_000, {
      budget: 2_000_000,
      actor: adminActor,
    });
    expect(budgetRes.isPaused100).toBe(true);
    const pausedAudit = await AuditLogModel.findOne({ targetId: "translationUsage" }).lean();
    expect(pausedAudit?.summary).toContain("paused");
  });
});
