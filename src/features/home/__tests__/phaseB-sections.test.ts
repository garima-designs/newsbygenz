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

describe("Phase B: Homepage Order, ArticleSection grids, Shows 9:14, Originals maxres", () => {
  it("places Hero, Latest News, first 2 categories, Shows, Originals, then remaining categories by default", () => {
    const categories = CATEGORIES.map((c, idx) => ({ ...c, order: idx + 1 }));
    const result = buildHomeSectionsSequence({
      activeCategories: categories,
      categoryArticlesBySlug: {
        politiq: [makeArticle("p1", "politiq")],
        "social-samaaj": [makeArticle("s1", "social-samaaj")],
        "private-patrachaar": [],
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
      "latest",
      "politiq",
      "social-samaaj",
      "shows",
      "originals",
      "desi-archive",
    ]);
  });

  it("switches ArticleSection cleanly between N=1 spotlight, N=2/3/4 grids, and N>=5 carousel", () => {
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

    expect(renderCount(1)).toContain("md:w-[55%]");
    expect(renderCount(2)).toContain("sm:grid-cols-2");
    expect(renderCount(3)).toContain("lg:grid-cols-3");
    expect(renderCount(4)).toContain("lg:grid-cols-4");
    expect(renderCount(5)).toContain("kbg-carousel-track");
  });

  it("renders ShowCard at 9:14 with pure gradient when coverImage is blank and links when set", () => {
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

    expect(html).toContain("aspect-[9/14]");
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
