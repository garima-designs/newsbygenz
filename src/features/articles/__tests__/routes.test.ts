import { createElement, Suspense, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import ArticlePage from "@/app/(site)/article/[slug]/page";
import CategoryPage from "@/app/(site)/[category]/page";
import { buildSafeArticleHtmlAndToc } from "@/features/articles/articleHtml.utils";
import { ArticlePageView } from "@/features/articles/ArticlePageView";
import { LocaleProvider } from "@/i18n/context";
import type { Article } from "@/types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/article/long-form-test",
  useSearchParams: () => new URLSearchParams(),
}));

describe("Dynamic route Suspense wrappers (Cache Components safe)", () => {
  it("renders synchronous Suspense shells for /article/[slug] and /[category] without awaiting params outside Suspense", () => {
    const articleElement = ArticlePage({
      params: Promise.resolve({ slug: "youth-push-digital-privacy-bill" }),
    });
    expect(articleElement.type).toBe(Suspense);

    const categoryElement = CategoryPage({
      params: Promise.resolve({ category: "politiq" }),
    });
    expect(categoryElement.type).toBe(Suspense);

    const fallbackHtml = renderToStaticMarkup(
      createElement("div", null, articleElement.props.fallback)
    );
    expect(fallbackHtml).toContain("Loading article");
  });

  it("renders a full 5,000-word article cleanly without truncation on /article/[slug]", () => {
    const words = Array.from({ length: 5000 }, (_, i) => `wordtoken${i + 1}`);
    const bodyHtml = `<p>${words.slice(0, 2500).join(" ")}</p><h2>Midpoint Analysis</h2><p>${words.slice(2500).join(" ")}</p>`;
    const { html: safeBodyHtml, toc } = buildSafeArticleHtmlAndToc(bodyHtml, []);

    const sampleArticle: Article = {
      id: "long-5k-id",
      slug: "long-form-5k-article",
      title: "Five Thousand Word Longform Test",
      excerpt: "Verifying full long-form rendering without truncation.",
      body: [],
      bodyHtml,
      category: "politiq",
      tag: "Policy",
      author: { name: "Khabar Desk", slug: "khabar-desk", avatar: "/brand/logo-app-icon.png" },
      readTimeMinutes: 25,
      publishedAt: "2026-12-09T09:00:00.000Z",
      heroImage: {
        src: "/brand/logo-app-icon.png",
        alt: "Test cover",
        focalPoint: { x: 50, y: 45 },
      },
      thumbnail: { src: "/brand/logo-app-icon.png", alt: "Thumb" },
      isFeatured: false,
      featuredOrder: 0,
      status: "published",
    };

    const rendered = renderToStaticMarkup(
      createElement(
        LocaleProvider,
        { initialLocale: "en" } as ComponentProps<typeof LocaleProvider>,
        createElement(ArticlePageView, {
          article: sampleArticle,
          safeBodyHtml,
          toc,
          relatedArticles: [],
          trendingArticles: [],
          moreInCategory: [],
          moreByAuthor: [],
          adjacent: { prev: null, next: null },
        })
      )
    );

    expect(rendered).toContain("wordtoken1 ");
    expect(rendered).toContain("wordtoken2500");
    expect(rendered).toContain("wordtoken5000");
  });

  it("renders EN|HI toggle, stacked Hindi section, and missing-Hindi fallback notice cleanly", () => {
    const bilingualArticle: Article = {
      id: "bi-view-1",
      slug: "bilingual-story-view",
      title: "Campus Innovation Policy Report",
      excerpt: "English standfirst summary.",
      body: [],
      bodyHtml: "<p>English full body paragraph.</p>",
      category: "politiq",
      tag: "Policy",
      author: { name: "Khabar Desk", slug: "khabar-desk", avatar: "/brand/logo-app-icon.png" },
      readTimeMinutes: 3,
      publishedAt: "2026-12-09T09:00:00.000Z",
      heroImage: { src: "/brand/logo-app-icon.png", alt: "Cover", focalPoint: { x: 50, y: 45 } },
      thumbnail: { src: "/brand/logo-app-icon.png", alt: "Thumb" },
      isFeatured: false,
      featuredOrder: 0,
      status: "published",
      displayMode: "toggle",
      translations: {
        hi: {
          title: "कैंपस नवाचार नीति रिपोर्ट",
          standfirst: "हिंदी संक्षिप्त विवरण।",
          body: "<p>यह मैन्युअल रूप से लिखी गई पूरी हिंदी रिपोर्ट है।</p>",
          readTimeMinutes: 2,
        },
      },
    };

    const hiBodyHtml = "<p>यह मैन्युअल रूप से लिखी गई पूरी हिंदी रिपोर्ट है।</p>";
    const toggleHtml = renderToStaticMarkup(
      createElement(
        LocaleProvider,
        { initialLocale: "en" } as ComponentProps<typeof LocaleProvider>,
        createElement(ArticlePageView, {
          article: bilingualArticle,
          safeBodyHtml: "<p>English full body paragraph.</p>",
          safeBodyHtmlHi: hiBodyHtml,
          toc: [],
          relatedArticles: [],
          trendingArticles: [],
          moreInCategory: [],
          moreByAuthor: [],
          adjacent: { prev: null, next: null },
        })
      )
    );
    expect(toggleHtml).not.toContain('data-testid="article-language-switcher"');
    expect(toggleHtml).not.toContain('data-testid="auto-translated-badge"');
    expect(toggleHtml).toContain("Campus Innovation Policy Report");
    expect(toggleHtml).toContain("Correspondent");

    const stackedHtml = renderToStaticMarkup(
      createElement(
        LocaleProvider,
        { initialLocale: "en" } as ComponentProps<typeof LocaleProvider>,
        createElement(ArticlePageView, {
          article: { ...bilingualArticle, displayMode: "stacked" },
          safeBodyHtml: "<p>English full body paragraph.</p>",
          safeBodyHtmlHi: hiBodyHtml,
          toc: [],
          relatedArticles: [],
          trendingArticles: [],
          moreInCategory: [],
          moreByAuthor: [],
          adjacent: { prev: null, next: null },
        })
      )
    );
    expect(stackedHtml).toContain('id="hindi-edition"');
    expect(stackedHtml).toContain('lang="hi"');
    expect(stackedHtml).toContain("कैंपस नवाचार नीति रिपोर्ट");
    expect(stackedHtml).toContain("यह मैन्युअल रूप से लिखी गई पूरी हिंदी रिपोर्ट है।");

    const enOnlyArticle: Article = {
      ...bilingualArticle,
      translations: undefined,
    };
    const missingHiHtml = renderToStaticMarkup(
      createElement(
        LocaleProvider,
        { initialLocale: "hi" } as ComponentProps<typeof LocaleProvider>,
        createElement(ArticlePageView, {
          article: enOnlyArticle,
          safeBodyHtml: "<p>English full body paragraph.</p>",
          toc: [],
          relatedArticles: [],
          trendingArticles: [],
          moreInCategory: [],
          moreByAuthor: [],
          adjacent: { prev: null, next: null },
        })
      )
    );
    expect(missingHiHtml).toContain("यह लेख केवल अंग्रेज़ी संस्करण में उपलब्ध है।");
  });
});
