import { describe, expect, it } from "vitest";
import { CATEGORY_TAGS_MAP, isValidTagForCategory, POLITIQ_TAGS } from "@/lib/categories.config";
import { parseArticlesData } from "@/lib/schemas/article.schema";
import { articlesRepository, MockArticleRepository } from "@/services/articles.repository";
import type { Article, Show, Video } from "@/types";

function makeArticle(overrides: Partial<Article> & { id: string }): Article {
  return {
    slug: `slug-${overrides.id}`,
    title: `Headline ${overrides.id}`,
    excerpt: "Short editorial summary for testing.",
    body: ["Paragraph one."],
    category: "genz",
    author: { name: "Test Author", avatar: "/mock/authors/test.svg" },
    readTimeMinutes: 5,
    publishedAt: "2026-11-28T10:00:00+05:30",
    heroImage: {
      src: `/mock/articles/${overrides.id}-hero.svg`,
      alt: "Hero image",
      focalPoint: { x: 50, y: 50 },
    },
    thumbnail: {
      src: `/mock/articles/${overrides.id}-thumb.svg`,
      alt: "Thumbnail image",
    },
    isFeatured: false,
    featuredOrder: 0,
    status: "published",
    ...overrides,
  };
}

const TEST_SHOWS: Show[] = [
  {
    id: "s2",
    slug: "show-two",
    title: "Show Two",
    coverImage: "/mock/shows/two.svg",
    gradient: "show-gradient-crimson",
    order: 2,
  },
  {
    id: "s1",
    slug: "show-one",
    title: "Show One",
    coverImage: "/mock/shows/one.svg",
    gradient: "show-gradient-purple",
    order: 1,
  },
];

const TEST_VIDEOS: Video[] = [
  {
    id: "v1",
    slug: "video-one",
    title: "Video One",
    tag: "KHABAR ORIGINALS",
    thumbnail: "/mock/videos/one.svg",
    youtubeUrl: "https://www.youtube.com/watch?v=test1",
    durationLabel: "10:00",
  },
];

describe("MockArticleRepository (synthetic cases)", () => {
  const sampleArticles: Article[] = [
    makeArticle({
      id: "h4",
      isFeatured: true,
      featuredOrder: 4,
      publishedAt: "2026-11-30T09:00:00+05:30",
    }),
    makeArticle({
      id: "h1",
      isFeatured: true,
      featuredOrder: 1,
      publishedAt: "2026-11-25T09:00:00+05:30",
    }),
    makeArticle({
      id: "h-draft",
      isFeatured: true,
      featuredOrder: 1,
      status: "draft",
      publishedAt: "2026-11-30T11:00:00+05:30",
    }),
    makeArticle({
      id: "h2",
      isFeatured: true,
      featuredOrder: 2,
      publishedAt: "2026-11-26T09:00:00+05:30",
    }),
    makeArticle({
      id: "h3",
      isFeatured: true,
      featuredOrder: 3,
      publishedAt: "2026-11-27T09:00:00+05:30",
    }),
    makeArticle({
      id: "h5",
      isFeatured: true,
      featuredOrder: 5,
      publishedAt: "2026-11-29T12:00:00+05:30",
    }),
    makeArticle({
      id: "side-1",
      category: "politiq",
      tag: "Policy",
      publishedAt: "2026-11-30T10:00:00+05:30",
    }),
    makeArticle({
      id: "side-2",
      category: "politiq",
      tag: "Legal",
      publishedAt: "2026-11-29T10:00:00+05:30",
    }),
    makeArticle({
      id: "side-3",
      category: "politiq",
      tag: "Governance",
      publishedAt: "2026-11-28T10:00:00+05:30",
    }),
    makeArticle({
      id: "older-politiq",
      category: "politiq",
      tag: "Parliament",
      publishedAt: "2026-11-21T10:00:00+05:30",
    }),
    makeArticle({
      id: "draft-politiq",
      category: "politiq",
      tag: "Policy",
      status: "draft",
      publishedAt: "2026-11-30T12:00:00+05:30",
    }),
  ];

  const repo = new MockArticleRepository(sampleArticles, TEST_SHOWS, TEST_VIDEOS);

  it("orders up to 4 published hero articles by featuredOrder ascending", async () => {
    const hero = await repo.getHeroArticles();
    expect(hero.map((a) => a.id)).toEqual(["h1", "h2", "h3", "h4"]);
    expect(hero.every((a) => a.status === "published")).toBe(true);
  });

  it("prioritizes optional latestOrder ahead of publishedAt in getLatest", async () => {
    const customRepo = new MockArticleRepository(
      [
        makeArticle({ id: "l-new", publishedAt: "2026-12-06T12:00:00+05:30" }),
        makeArticle({ id: "l-pinned-2", publishedAt: "2026-12-01T10:00:00+05:30", latestOrder: 2 }),
        makeArticle({ id: "l-pinned-1", publishedAt: "2026-12-01T09:00:00+05:30", latestOrder: 1 }),
      ],
      TEST_SHOWS,
      TEST_VIDEOS
    );
    const latest = await customRepo.getLatest(3);
    expect(latest.map((a) => a.id)).toEqual(["l-pinned-1", "l-pinned-2", "l-new"]);
  });

  it("never returns draft articles across any query method", async () => {
    const [hero, side, latest, byCat, byTag, bySlug] = await Promise.all([
      repo.getHeroArticles(),
      repo.getHeroSideArticles(),
      repo.getLatest(50),
      repo.getByCategory("politiq"),
      repo.getByTag("Policy"),
      repo.getBySlug("slug-draft-politiq"),
    ]);

    const allIds = [...hero, ...side, ...latest, ...byCat, ...byTag].map((a) => a.id);
    expect(allIds).not.toContain("h-draft");
    expect(allIds).not.toContain("draft-politiq");
    expect(bySlug).toBeNull();
  });

  it("excludes hero articles from getHeroSideArticles and returns next 3 latest published", async () => {
    const hero = await repo.getHeroArticles();
    const heroIds = new Set(hero.map((a) => a.id));
    const side = await repo.getHeroSideArticles();

    expect(side).toHaveLength(3);
    expect(side.every((a) => !heroIds.has(a.id))).toBe(true);
    expect(side.map((a) => a.id)).toEqual(["side-1", "h5", "side-2"]);
  });

  it("paginates getByCategory with limit and offset newest-first", async () => {
    const page1 = await repo.getByCategory("politiq", { limit: 2, offset: 0 });
    const page2 = await repo.getByCategory("politiq", { limit: 2, offset: 2 });
    const emptyPage = await repo.getByCategory("politiq", { limit: 2, offset: 10 });

    expect(page1.map((a) => a.id)).toEqual(["side-1", "side-2"]);
    expect(page2.map((a) => a.id)).toEqual(["side-3", "older-politiq"]);
    expect(emptyPage).toEqual([]);
  });

  it("returns shows sorted by order", async () => {
    const shows = await repo.getShows();
    expect(shows.map((s) => s.id)).toEqual(["s1", "s2"]);
  });

  it("validates tag-per-category rules via helper and Zod schema", () => {
    expect(isValidTagForCategory("genz", "Gaming")).toBe(true);
    expect(isValidTagForCategory("genz", "Governance")).toBe(false);
    expect(isValidTagForCategory("virasaat", "Campus")).toBe(false);

    expect(() =>
      parseArticlesData([
        makeArticle({
          id: "invalid-tag",
          category: "genz",
          tag: "Parliament",
        }),
      ])
    ).toThrow();
  });

  it("fails loudly via Zod when mock payload is invalid", () => {
    expect(() => new MockArticleRepository([{ id: "broken" }], TEST_SHOWS, TEST_VIDEOS)).toThrow();
  });
});

describe("Default articlesRepository mock dataset", () => {
  it("loads 24+ published articles, 4 featured hero items, 6 PoliticQ tags, 5 shows, and 6 originals", async () => {
    const [hero, side, latestAll, politiq, shows, originals] = await Promise.all([
      articlesRepository.getHeroArticles(),
      articlesRepository.getHeroSideArticles(),
      articlesRepository.getLatest(50),
      articlesRepository.getByCategory("politiq"),
      articlesRepository.getShows(),
      articlesRepository.getOriginals(),
    ]);

    expect(latestAll.length).toBeGreaterThanOrEqual(24);
    expect(latestAll.every((a) => a.status === "published")).toBe(true);
    expect(hero.map((a) => a.featuredOrder)).toEqual([1, 2, 3, 4]);
    expect(side).toHaveLength(3);
    expect(side.every((s) => !hero.some((h) => h.id === s.id))).toBe(true);

    const politiqTags = new Set(politiq.map((a) => a.tag));
    for (const tag of POLITIQ_TAGS) {
      expect(politiqTags.has(tag)).toBe(true);
    }

    expect(shows).toHaveLength(5);
    expect(shows.map((s) => s.order)).toEqual([1, 2, 3, 4, 5]);

    expect(originals).toHaveLength(6);
    expect(originals[0]).toMatchObject({
      id: expect.any(String),
      slug: expect.any(String),
      title: expect.any(String),
      tag: expect.any(String),
      thumbnail: expect.any(String),
      youtubeUrl: expect.stringContaining("https://"),
    });
  });

  it("returns 6 articles covering every tag for genz, samajik-vibe, hisaab-kitaab, and hustle", async () => {
    const categories = ["genz", "samajik-vibe", "hisaab-kitaab", "hustle"] as const;

    for (const category of categories) {
      const items = await articlesRepository.getByCategory(category, { limit: 6 });
      expect(items).toHaveLength(6);
      const presentTags = new Set(items.map((item) => item.tag));
      for (const expectedTag of CATEGORY_TAGS_MAP[category]) {
        expect(presentTags.has(expectedTag)).toBe(true);
      }
    }
  });

  it("searches published articles across localized titles, excerpts, and tags", async () => {
    const matches = await articlesRepository.search("privacy");
    expect(matches.length).toBeGreaterThan(0);
    expect(matches[0]?.slug).toBe("youth-push-digital-privacy-bill");

    const hiMatches = await articlesRepository.search("प्राइवेसी", { locale: "hi" });
    expect(hiMatches.length).toBeGreaterThan(0);
    expect(hiMatches[0]?.slug).toBe("youth-push-digital-privacy-bill");
  });
});
