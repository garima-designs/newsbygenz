import { describe, expect, it } from "vitest";
import { filterArticlesByQuery } from "@/features/search/search.utils";
import type { Article } from "@/types";

const NOW = Date.now();
const DAY_MS = 24 * 60 * 60 * 1000;

function makeArticle(overrides: Partial<Article>): Article {
  return {
    id: overrides.id ?? "a1",
    slug: overrides.slug ?? "sample-slug",
    title: overrides.title ?? "Sample Headline",
    excerpt: overrides.excerpt ?? "Sample summary",
    body: overrides.body ?? ["Sample body text for testing search."],
    category: overrides.category ?? "politiq",
    tag: overrides.tag ?? "Governance",
    author: overrides.author ?? {
      id: "auth-1",
      name: "Sweta Mishra",
      avatar: "/brand/logo.png",
    },
    publishedAt: overrides.publishedAt ?? new Date(NOW - 2 * DAY_MS).toISOString(),
    readTimeMinutes: overrides.readTimeMinutes ?? 4,
    heroImage: overrides.heroImage ?? {
      src: "/brand/logo.png",
      alt: "Cover",
      focalPoint: { x: 50, y: 50 },
    },
    thumbnail: overrides.thumbnail ?? {
      src: "/brand/logo.png",
      alt: "Thumb",
    },
    featuredOrder: overrides.featuredOrder ?? 1,
    isFeatured: overrides.isFeatured ?? true,
    status: "published",
    views: overrides.views ?? 10,
    translations: overrides.translations,
  };
}

describe("D4 search filtering, sorting, and bilingual strictness", () => {
  const pool: Article[] = [
    makeArticle({
      id: "en-recent-pol",
      title: "Parliament Budget Debate Turns Sharp",
      category: "politiq",
      publishedAt: new Date(NOW - 2 * DAY_MS).toISOString(),
      views: 50,
    }),
    makeArticle({
      id: "en-old-pop",
      title: "Parliament Heritage and Archives",
      category: "desi-archive",
      publishedAt: new Date(NOW - 20 * DAY_MS).toISOString(),
      views: 900,
    }),
    makeArticle({
      id: "en-ancient",
      title: "Parliament History From 1952",
      category: "desi-archive",
      publishedAt: new Date(NOW - 45 * DAY_MS).toISOString(),
      views: 1200,
    }),
    makeArticle({
      id: "hi-only",
      title: "",
      body: [],
      category: "politiq",
      translations: {
        hi: {
          title: "संसद में बजट पर तीखी बहस",
          standfirst: "युवा मुद्दों पर सवाल",
          body: "<p>संसद सत्र में आज नई नीति पर चर्चा हुई।</p>",
        },
      },
    }),
  ];

  it("filters by category and respects strict language isolation", () => {
    const politiqOnly = filterArticlesByQuery(pool, "Parliament", {
      locale: "en",
      category: "politiq",
    });
    expect(politiqOnly.map((a) => a.id)).toEqual(["en-recent-pol"]);

    const hiMatches = filterArticlesByQuery(pool, "संसद", { locale: "hi" });
    expect(hiMatches.map((a) => a.id)).toEqual(["hi-only"]);

    // English article lacking Hindi body must NOT leak into Hindi search
    const noEnLeak = filterArticlesByQuery(pool, "Parliament", { locale: "hi" });
    expect(noEnLeak).toEqual([]);
  });

  it("filters by dateRange (7d, 30d) and sorts by popular or latest", () => {
    const last7d = filterArticlesByQuery(pool, "Parliament", {
      locale: "en",
      dateRange: "7d",
    });
    expect(last7d.map((a) => a.id)).toEqual(["en-recent-pol"]);

    const last30dPopular = filterArticlesByQuery(pool, "Parliament", {
      locale: "en",
      dateRange: "30d",
      sort: "popular",
    });
    expect(last30dPopular.map((a) => a.id)).toEqual(["en-old-pop", "en-recent-pol"]);
  });
});
