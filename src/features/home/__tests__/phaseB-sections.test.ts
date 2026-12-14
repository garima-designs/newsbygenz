/* eslint-disable react/no-children-prop */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  FALLBACK_PUBLIC_SETTINGS,
  SiteSettingsProvider,
} from "@/components/providers/SiteSettingsContext";
import { ArticleSection } from "@/features/articles/ArticleSection";
import { buildHomeSectionsSequence } from "@/features/home/homeSections";
import { VideoCard } from "@/features/originals/VideoCard";
import { ShowCard } from "@/features/shows/ShowCard";
import { LocaleProvider } from "@/i18n/context";
import { CATEGORIES } from "@/lib/categories.config";
import type { Article, Show, Video } from "@/types";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

function makeArticle(id: string, category: Article["category"] = "politiq"): Article {
  return {
    id,
    slug: `story-${id}`,
    title: `Headline for Story ${id}`,
    excerpt: "Short standfirst summary.",
    body: ["Full body paragraph."],
    category,
    tag: "Report",
    author: { name: "Aanya", avatar: "/brand/logo-app-icon.png" },
    publishedAt: "2026-12-12T10:00:00.000Z",
    readTimeMinutes: 3,
    heroImage: { src: "/brand/logo-app-icon.png", alt: "Hero", focalPoint: { x: 50, y: 50 } },
    thumbnail: { src: "/brand/logo-app-icon.png", alt: "Thumb" },
    isFeatured: false,
    featuredOrder: 0,
    status: "published",
  };
}

describe("Phase B: Homepage Order, ArticleSection grids, Shows 4:7, Originals maxres", () => {
  it("places Hero, Shows, Latest News, PolitiQ, Social Samaaj, Originals, then remaining categories by default", () => {
    const categories = CATEGORIES.map((c, idx) => ({ ...c, order: idx + 1 }));
    const result = buildHomeSectionsSequence({
      activeCategories: categories,
      categoryArticlesBySlug: {
        politiq: [makeArticle("p1", "politiq")],
        "social-samaaj": [makeArticle("s1", "social-samaaj")],
        "private-patrachaar": [makeArticle("pr1", "private-patrachaar")],
        "desi-archive": [makeArticle("d1", "desi-archive")],
      },
      sectionOverrides: [],
      shows: [
        {
          id: "sh1",
          slug: "pulse-check",
          title: "Pulse Check",
          coverImage: "",
          gradient: "show-gradient-purple",
          order: 1,
        },
      ],
      latestArticles: [makeArticle("l1", "politiq")],
      videos: [
        {
          id: "v1",
          slug: "vid-1",
          title: "Explainer Video",
          tag: "Originals",
          thumbnail: "https://i.ytimg.com/vi/M7lc1UVf-VE/hqdefault.jpg",
          youtubeUrl: "https://www.youtube.com/watch?v=M7lc1UVf-VE",
        },
      ],
    });

    expect(result.map((s) => s.id)).toEqual([
      "hero",
      "shows",
      "latest",
      "politiq",
      "social-samaaj",
      "originals",
      "private-patrachaar",
      "desi-archive",
    ]);
  });

  it("renders uniform kbg-carousel-track article cards across 1, 2, 3, 4, and 5+ items without stretching sparse rails", () => {
    const categories = CATEGORIES.map((c, idx) => ({ ...c, order: idx + 1 }));
    const renderCount = (count: number) =>
      renderToStaticMarkup(
        createElement(SiteSettingsProvider, {
          settings: FALLBACK_PUBLIC_SETTINGS,
          activeCategories: categories,
          children: createElement(LocaleProvider, {
            initialLocale: "en",
            children: createElement(ArticleSection, {
              id: "politiq",
              title: "PolitiQ",
              subtitle: "Desc",
              pillMode: "category",
              articles: Array.from({ length: count }, (_, idx) => makeArticle(`${idx + 1}`)),
            }),
          }),
        })
      );

    for (const n of [1, 2, 3, 4, 5]) {
      const html = renderCount(n);
      expect(html).toContain("kbg-carousel-track");
      expect(html).not.toContain("md:w-[55%]");
    }
  });

  it("renders ShowCard at 4:7 with pure gradient when coverImage is blank and links when set", () => {
    const show: Show = {
      id: "sh1",
      slug: "pulse-check",
      title: "Pulse Check",
      coverImage: "",
      gradient: "show-gradient-purple",
      order: 1,
      link: "/politiq",
    };

    const html = renderToStaticMarkup(
      createElement(LocaleProvider, {
        initialLocale: "en",
        children: createElement(ShowCard, { show }),
      })
    );

    expect(html).toContain("aspect-[4/7]");
    expect(html).toContain("var(--show-gradient-purple)");
    expect(html).not.toContain("<img");
    expect(html).toContain('href="/politiq"');
  });

  it("prefers maxresdefault thumbnail for default YouTube URLs in VideoCard", () => {
    const video: Video = {
      id: "v1",
      slug: "yt-1",
      title: "Budget Explained",
      tag: "Originals",
      thumbnail: "https://i.ytimg.com/vi/M7lc1UVf-VE/hqdefault.jpg",
      youtubeUrl: "https://www.youtube.com/watch?v=M7lc1UVf-VE",
    };

    const html = renderToStaticMarkup(
      createElement(LocaleProvider, {
        initialLocale: "en",
        children: createElement(VideoCard, { video }),
      })
    );

    expect(html).toContain("maxresdefault.jpg");
  });
});
