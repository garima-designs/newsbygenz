import { describe, expect, it } from "vitest";
import {
  clampSlideIndex,
  getNextSlideIndex,
  getPrevSlideIndex,
  resolveHeroSlides,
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
});
