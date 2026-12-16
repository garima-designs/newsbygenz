import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ArticlePageView } from "@/features/articles/ArticlePageView";
import { LocaleProvider } from "@/i18n/context";
import type { Article } from "@/types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/article/auto-seo-check",
  useSearchParams: () => new URLSearchParams("lang=hi"),
}));

const BASE_ARTICLE: Article = {
  id: "art-seo-1",
  slug: "auto-seo-check",
  title: "Youth Budget Policy Explainer",
  excerpt: "Clear look at central youth grants.",
  body: ["Verified English reporting on youth fellowships."],
  bodyHtml: "<p>Verified English reporting on youth fellowships.</p>",
  category: "politiq",
  tag: "Governance",
  author: { name: "Khabar Desk", slug: "khabar-desk", avatar: "/brand/logo-app-icon.png" },
  readTimeMinutes: 3,
  publishedAt: "2026-12-10T10:00:00.000Z",
  heroImage: { src: "/brand/logo-app-icon.png", alt: "Cover", focalPoint: { x: 64, y: 42 } },
  thumbnail: { src: "/brand/logo-app-icon.png", alt: "Cover" },
  isFeatured: false,
  featuredOrder: 0,
  status: "published",
  translations: {
    en: { source: "manual" },
    hi: {
      title: "युवा बजट नीति व्याख्या",
      standfirst: "केंद्रीय युवा अनुदानों की स्पष्ट समीक्षा।",
      body: "<p>युवा फेलोशिप पर सत्यापित हिंदी रिपोर्ट।</p>",
      source: "auto",
      sourceLang: "en",
      reviewed: false,
    },
  },
};

function renderArticleView(article: Article, initialArticleLang: "en" | "hi" = "hi") {
  return renderToStaticMarkup(
    createElement(
      LocaleProvider,
      { initialLocale: initialArticleLang } as ComponentProps<typeof LocaleProvider>,
      createElement(ArticlePageView, {
        article,
        safeBodyHtml: article.bodyHtml || "",
        toc: [],
        safeBodyHtmlHi: article.translations?.hi?.body || "",
        tocHi: [],
        initialArticleLang,
        relatedArticles: [],
        trendingArticles: [],
        moreInCategory: [],
        moreByAuthor: [],
        adjacent: { prev: null, next: null },
      })
    )
  );
}

describe("Phase 5: Public Auto-Translation Badges & SEO", () => {
  it("removes secondary auto-translated badge and switch-to-original banner from article pages", () => {
    const autoHtml = renderArticleView(BASE_ARTICLE, "hi");
    expect(autoHtml).toContain("युवा बजट नीति व्याख्या");
    expect(autoHtml).not.toContain('data-testid="auto-translated-badge"');
    expect(autoHtml).not.toContain('data-testid="article-language-switcher"');
    expect(autoHtml).not.toContain("अंग्रेज़ी से स्वचालित अनुवाद");
    expect(autoHtml).not.toContain("मूल लेख पढ़ें");

    const manualArticle: Article = {
      ...BASE_ARTICLE,
      translations: {
        ...BASE_ARTICLE.translations,
        hi: {
          ...BASE_ARTICLE.translations?.hi,
          source: "manual",
          edited: true,
        },
      },
    };
    const manualHtml = renderArticleView(manualArticle, "hi");
    expect(manualHtml).not.toContain("अंग्रेज़ी से स्वचालित अनुवाद");
    expect(manualHtml).not.toContain('data-testid="auto-translated-badge"');
  });

  it("outputs noindex,follow on unreviewed auto pages when indexAutoTranslated is false, and indexes once reviewed", async () => {
    vi.resetModules();
    let currentArticle: Article = BASE_ARTICLE;

    vi.doMock("@/services/cachedContent", () => ({
      getCachedArticleBySlug: async () => currentArticle,
      getCachedSiteSettings: async () => ({
        translation: {
          enabled: true,
          monthlyCharBudget: 2_000_000,
          indexAutoTranslated: false,
          glossary: [],
        },
      }),
      getCachedActiveCategories: async () => [],
      getCachedRelatedArticles: async () => [],
      getCachedTrendingArticles: async () => [],
      getCachedCategoryArticles: async () => [],
      getCachedAuthorProfile: async () => null,
      getCachedAdjacentCategoryArticles: async () => ({ prev: null, next: null }),
      getUncachedArticleForPreview: async () => null,
    }));
    vi.doMock("@/i18n/server", () => ({
      getRequestLocale: async () => "hi",
    }));

    const { generateMetadata } = await import("@/app/(site)/article/[slug]/page");

    const unreviewedMeta = await generateMetadata({
      params: Promise.resolve({ slug: "auto-seo-check" }),
      searchParams: Promise.resolve({ lang: "hi" }),
    });
    expect(unreviewedMeta.robots).toEqual({ index: false, follow: true });
    expect(unreviewedMeta.alternates?.canonical).toContain("?lang=hi");
    expect(unreviewedMeta.alternates?.languages).toHaveProperty("en-IN");
    expect(unreviewedMeta.alternates?.languages).toHaveProperty("hi-IN");

    currentArticle = {
      ...BASE_ARTICLE,
      translations: {
        ...BASE_ARTICLE.translations,
        hi: { ...BASE_ARTICLE.translations?.hi, reviewed: true },
      },
    };
    const reviewedMeta = await generateMetadata({
      params: Promise.resolve({ slug: "auto-seo-check" }),
      searchParams: Promise.resolve({ lang: "hi" }),
    });
    expect(reviewedMeta.robots).toBeUndefined();

    vi.doUnmock("@/services/cachedContent");
    vi.doUnmock("@/i18n/server");
  });
});
