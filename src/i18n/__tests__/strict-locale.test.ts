import { describe, expect, it, vi } from "vitest";
import {
  deriveHeroSecondaryCards,
  resolveHeroSlidesAndPool,
} from "@/features/hero/heroSlider.utils";
import { filterArticlesByQuery } from "@/features/search/search.utils";
import {
  filterArticlesForLocale,
  hasEnglishTranslation,
  hasHindiTranslation,
  localized,
  localizedAuthor,
} from "@/i18n/localized";
import { MockArticleRepository } from "@/services/articles.repository";
import type { Article } from "@/types";

const EN_ONLY: Article = {
  id: "en-1",
  slug: "english-only-story",
  title: "English Exclusive Dispatch",
  excerpt: "Coverage published solely in English.",
  body: ["Full English report paragraph."],
  bodyHtml: "<p>Full English report paragraph.</p>",
  category: "politiq",
  tag: "Governance",
  tags: ["Policy"],
  author: {
    id: "auth-1",
    name: "Aanya Sharma",
    nameHi: "आन्या शर्मा",
    slug: "aanya-sharma",
    avatar: "/brand/logo-app-icon.png",
    bio: "English political bio.",
    bioHi: "हिंदी राजनीतिक परिचय।",
    title: "Editor",
    titleHi: "संपादक",
  },
  readTimeMinutes: 4,
  publishedAt: "2026-12-10T10:00:00Z",
  heroImage: { src: "/brand/logo-app-icon.png", alt: "EN", focalPoint: { x: 50, y: 50 } },
  thumbnail: { src: "/brand/logo-app-icon.png", alt: "EN" },
  isFeatured: true,
  featuredOrder: 1,
  status: "published",
};

const HI_ONLY: Article = {
  id: "hi-1",
  slug: "hindi-only-story",
  title: "",
  excerpt: "",
  body: [],
  bodyHtml: "",
  category: "politiq",
  tag: "Policy",
  tags: ["Policy"],
  author: { ...EN_ONLY.author },
  readTimeMinutes: 3,
  publishedAt: "2026-12-10T09:00:00Z",
  heroImage: { src: "/brand/logo-app-icon.png", alt: "HI", focalPoint: { x: 50, y: 50 } },
  thumbnail: { src: "/brand/logo-app-icon.png", alt: "HI" },
  isFeatured: true,
  featuredOrder: 2,
  status: "published",
  translations: {
    hi: {
      title: "केवल हिंदी विशेष रिपोर्ट",
      standfirst: "यह रिपोर्ट केवल हिन्दी में है।",
      body: "<p>केवल हिन्दी में प्रकाशित पूरा लेख।</p>",
    },
  },
};

const BOTH_LANGS: Article = {
  id: "bi-1",
  slug: "bilingual-story",
  title: "Bilingual Economic Policy Brief",
  excerpt: "English standfirst for bilingual report.",
  body: ["English body copy for bilingual policy story."],
  bodyHtml: "<p>English body copy for bilingual policy story.</p>",
  category: "politiq",
  tag: "Governance",
  tags: ["Policy"],
  author: { ...EN_ONLY.author },
  readTimeMinutes: 5,
  publishedAt: "2026-12-10T08:00:00Z",
  heroImage: { src: "/brand/logo-app-icon.png", alt: "BI", focalPoint: { x: 50, y: 50 } },
  thumbnail: { src: "/brand/logo-app-icon.png", alt: "BI" },
  isFeatured: true,
  featuredOrder: 3,
  status: "published",
  translations: {
    hi: {
      title: "द्विभाषी आर्थिक नीति रिपोर्ट",
      standfirst: "दोनों भाषाओं में प्रकाशित लेख।",
      body: "<p>द्विभाषी नीति कहानी का हिन्दी पाठ।</p>",
    },
  },
};

const FUTURE_HI: Article = {
  ...HI_ONLY,
  id: "hi-future",
  slug: "future-hindi-story",
  publishedAt: "2099-01-01T00:00:00Z",
};

const ALL_FIXTURES = [EN_ONLY, HI_ONLY, BOTH_LANGS, FUTURE_HI];

describe("Phase 1: Strict EN / HI public filtering across all listings", () => {
  it("classifies English-only, Hindi-only, and bilingual articles strictly by non-empty title + body", () => {
    expect(hasEnglishTranslation(EN_ONLY)).toBe(true);
    expect(hasHindiTranslation(EN_ONLY)).toBe(false);

    expect(hasEnglishTranslation(HI_ONLY)).toBe(false);
    expect(hasHindiTranslation(HI_ONLY)).toBe(true);

    expect(hasEnglishTranslation(BOTH_LANGS)).toBe(true);
    expect(hasHindiTranslation(BOTH_LANGS)).toBe(true);
  });

  it("never mixes languages in filterArticlesForLocale and handles hero, NEXT card, side cards, latest, category, tag, related, search", async () => {
    const repo = new MockArticleRepository(ALL_FIXTURES, [], []);

    const enHero = await repo.getHeroArticles("en");
    const hiHero = await repo.getHeroArticles("hi");
    expect(enHero.map((a) => a.id)).toEqual(["en-1", "bi-1"]);
    expect(hiHero.map((a) => a.id)).toEqual(["hi-1", "bi-1"]);

    const enPool = resolveHeroSlidesAndPool({
      mode: "auto",
      slideCount: 4,
      latestPublished: await repo.getLatest(20, "en"),
    });
    expect(enPool.slides.map((a) => a.id)).toEqual(["en-1", "bi-1"]);
    const enSecondary = deriveHeroSecondaryCards(enPool.slides, 0, enPool.extraPool);
    expect(enSecondary.nextSlide?.id).toBe("bi-1");
    expect(enSecondary.sideArticles.every((a) => hasEnglishTranslation(a))).toBe(true);

    const hiPool = resolveHeroSlidesAndPool({
      mode: "auto",
      slideCount: 4,
      latestPublished: await repo.getLatest(20, "hi"),
    });
    expect(hiPool.slides.map((a) => a.id)).toEqual(["hi-1", "bi-1"]);
    const hiSecondary = deriveHeroSecondaryCards(hiPool.slides, 0, hiPool.extraPool);
    expect(hiSecondary.nextSlide?.id).toBe("bi-1");
    expect(hiSecondary.sideArticles.every((a) => hasHindiTranslation(a))).toBe(true);

    expect((await repo.getLatest(10, "en")).map((a) => a.id)).toEqual(["en-1", "bi-1"]);
    expect((await repo.getLatest(10, "hi")).map((a) => a.id)).toEqual(["hi-1", "bi-1"]);

    expect((await repo.getByCategory("politiq", { locale: "en" })).map((a) => a.id)).toEqual([
      "en-1",
      "bi-1",
    ]);
    expect((await repo.getByCategory("politiq", { locale: "hi" })).map((a) => a.id)).toEqual([
      "hi-1",
      "bi-1",
    ]);

    expect((await repo.getByTag("Governance", 10, undefined, "en")).map((a) => a.id)).toEqual([
      "en-1",
      "bi-1",
    ]);
    expect((await repo.getByTag("Governance", 10, undefined, "hi")).map((a) => a.id)).toEqual([
      "bi-1",
    ]);

    const enRelated = await repo.getRelated(BOTH_LANGS, 4, "en");
    const hiRelated = await repo.getRelated(BOTH_LANGS, 4, "hi");
    expect(enRelated.map((a) => a.id)).toEqual(["en-1"]);
    expect(hiRelated.map((a) => a.id)).toEqual(["hi-1"]);

    expect(
      filterArticlesByQuery(ALL_FIXTURES, "Policy", { locale: "en" }).map((a) => a.id)
    ).toEqual(["bi-1", "en-1"]);
    expect(
      filterArticlesByQuery(ALL_FIXTURES, "Policy", { locale: "hi" }).map((a) => a.id)
    ).toEqual(["hi-1", "bi-1"]);

    expect(localized(BOTH_LANGS, "en").title).toBe("Bilingual Economic Policy Brief");
    expect(localized(BOTH_LANGS, "hi").title).toBe("द्विभाषी आर्थिक नीति रिपोर्ट");
    expect(localizedAuthor(BOTH_LANGS.author, "hi")).toEqual({
      name: "आन्या शर्मा",
      bio: "हिंदी राजनीतिक परिचय।",
      title: "संपादक",
    });
  });

  it("emits language-specific sitemap entries and RSS feeds without mixing languages", async () => {
    const published = [EN_ONLY, HI_ONLY, BOTH_LANGS];
    vi.resetModules();
    const { isArticleAvailableInLocale } = await import("@/i18n/localized");
    vi.doMock("@/services/cachedContent", () => ({
      getCachedLatestArticles: async (_limit?: number, loc?: "en" | "hi") =>
        loc ? filterArticlesForLocale(published, loc) : published,
      getCachedSitemapArticles: async () =>
        published.map((item) => ({
          slug: item.slug,
          category: item.category,
          title: item.title,
          titleHi: item.titleHi || item.translations?.hi?.title || "",
          publishedAt: item.publishedAt,
          updatedAt: item.updatedAt || item.publishedAt,
          authorSlug: item.author.slug || "aanya-sharma",
          enIndexable: isArticleAvailableInLocale(item, "en"),
          hiIndexable: isArticleAvailableInLocale(item, "hi"),
        })),
      getCachedActiveCategories: async () => [
        { id: "politiq", slug: "politiq", label: "PolitiQ", description: "desc" },
      ],
      getCachedSiteSettings: async () => ({
        translation: { indexAutoTranslated: false },
      }),
    }));

    const { buildArticlesSitemapXml } = await import("@/server/services/sitemaps.service");
    const { GET: getRss } = await import("@/app/rss.xml/route");

    const [enXml, hiXml] = await Promise.all([
      buildArticlesSitemapXml("en"),
      buildArticlesSitemapXml("hi"),
    ]);
    expect(enXml).toContain("/article/english-only-story</loc>");
    expect(enXml).not.toContain("/article/hindi-only-story");
    expect(enXml).toContain("/article/bilingual-story</loc>");

    expect(hiXml).not.toContain("/article/english-only-story");
    expect(hiXml).toContain("/article/hindi-only-story?lang=hi</loc>");
    expect(hiXml).toContain("/article/bilingual-story?lang=hi</loc>");

    const enRssRes = await getRss(new Request("http://localhost:3000/rss.xml"));
    const enRssXml = await enRssRes.text();
    expect(enRssXml).toContain("English Exclusive Dispatch");
    expect(enRssXml).toContain("Bilingual Economic Policy Brief");
    expect(enRssXml).not.toContain("केवल हिंदी विशेष रिपोर्ट");

    const hiRssRes = await getRss(new Request("http://localhost:3000/rss.xml?lang=hi"));
    const hiRssXml = await hiRssRes.text();
    expect(hiRssXml).toContain("केवल हिंदी विशेष रिपोर्ट");
    expect(hiRssXml).toContain("द्विभाषी आर्थिक नीति रिपोर्ट");
    expect(hiRssXml).not.toContain("English Exclusive Dispatch");

    vi.doUnmock("@/services/cachedContent");
  });
});
