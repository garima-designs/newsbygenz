import { describe, expect, it } from "vitest";
import {
  clampSlideIndex,
  deriveHeroSecondaryCards,
  getNextSlideIndex,
  getPrevSlideIndex,
  resolveHeroSlides,
  resolveHeroSlidesAndPool,
} from "@/features/hero/heroSlider.utils";
import type { Article } from "@/types";

function makeStubArticle(id: string): Article {
  return {
    id,
    slug: `slug-${id}`,
    title: `Title ${id}`,
    excerpt: "Summary text.",
    body: ["Paragraph one."],
    category: "politiq",
    author: { name: "Test Author", avatar: "/mock/authors/test.svg" },
    readTimeMinutes: 5,
    publishedAt: "2026-11-30T08:00:00+05:30",
    heroImage: {
      src: `/mock/articles/${id}-hero.svg`,
      alt: "Hero image",
      focalPoint: { x: 50, y: 50 },
    },
    thumbnail: {
      src: `/mock/articles/${id}-thumb.svg`,
      alt: "Thumbnail",
    },
    isFeatured: true,
    featuredOrder: 1,
    status: "published",
  };
}

describe("hero slider index helpers", () => {
  it("clamps indices safely within slide bounds", () => {
    expect(clampSlideIndex(-2, 4)).toBe(0);
    expect(clampSlideIndex(2, 4)).toBe(2);
    expect(clampSlideIndex(9, 4)).toBe(3);
    expect(clampSlideIndex(1, 0)).toBe(0);
  });

  it("wraps next slide index around available slides", () => {
    expect(getNextSlideIndex(0, 4)).toBe(1);
    expect(getNextSlideIndex(3, 4)).toBe(0);
    expect(getNextSlideIndex(0, 1)).toBe(0);
    expect(getNextSlideIndex(0, 0)).toBe(0);
  });

  it("wraps previous slide index around available slides", () => {
    expect(getPrevSlideIndex(0, 4)).toBe(3);
    expect(getPrevSlideIndex(2, 4)).toBe(1);
    expect(getPrevSlideIndex(0, 1)).toBe(0);
    expect(getPrevSlideIndex(0, 0)).toBe(0);
  });

  it("falls back to latest article when zero featured articles exist", () => {
    const latest = [makeStubArticle("latest-1"), makeStubArticle("latest-2")];
    const featured = [makeStubArticle("feat-1"), makeStubArticle("feat-2")];

    expect(resolveHeroSlides(featured, latest).map((a) => a.id)).toEqual(["feat-1", "feat-2"]);
    expect(resolveHeroSlides([], latest).map((a) => a.id)).toEqual(["latest-1"]);
    expect(resolveHeroSlides([], [])).toEqual([]);
  });

  it("auto-selects latest N published articles and derives non-repeating next/side cards", () => {
    const articles = [
      { ...makeStubArticle("a1"), publishedAt: "2026-12-01T08:00:00Z" },
      { ...makeStubArticle("a2"), publishedAt: "2026-12-05T08:00:00Z" },
      { ...makeStubArticle("a3"), publishedAt: "2026-12-04T08:00:00Z" },
      { ...makeStubArticle("a4"), publishedAt: "2026-12-03T08:00:00Z" },
      { ...makeStubArticle("a5"), publishedAt: "2026-12-02T08:00:00Z" },
      {
        ...makeStubArticle("draft-new"),
        status: "draft" as const,
        publishedAt: "2026-12-07T08:00:00Z",
      },
    ];

    const auto = resolveHeroSlidesAndPool({
      mode: "auto",
      slideCount: 4,
      latestPublished: articles,
    });
    expect(auto.slides.map((s) => s.id)).toEqual(["a2", "a3", "a4", "a5"]);
    expect(auto.extraPool.map((s) => s.id)).toEqual(["a1"]);

    const manual = resolveHeroSlidesAndPool({
      mode: "manual",
      slideCount: 4,
      pinnedIds: ["a1", "a4", "draft-new"],
      latestPublished: articles,
    });
    expect(manual.slides.map((s) => s.id)).toEqual(["a1", "a4", "a2", "a3"]);

    const secondary = deriveHeroSecondaryCards(auto.slides, 0, auto.extraPool);
    expect(secondary.nextSlide?.id).toBe("a3");
    expect(secondary.sideArticles.map((s) => s.id)).toEqual(["a4", "a5", "a1"]);
    expect(secondary.sideArticles.some((s) => s.id === auto.slides[0].id)).toBe(false);

    // Edge case: only 2 published articles
    const small = deriveHeroSecondaryCards([articles[0], articles[1]], 0, []);
    expect(small.nextSlide?.id).toBe("a2");
    expect(small.sideArticles.map((s) => s.id)).toEqual(["a2"]);

    // Edge case: strictly 1 published article
    const singleOnly = resolveHeroSlidesAndPool({
      mode: "auto",
      slideCount: 4,
      latestPublished: [articles[0]],
    });
    expect(singleOnly.slides).toHaveLength(1);
    const singleSecondary = deriveHeroSecondaryCards(singleOnly.slides, 0, singleOnly.extraPool);
    expect(singleSecondary.nextSlide).toBeUndefined();
    expect(singleSecondary.sideArticles).toEqual([]);
  });
});
