import { describe, expect, it } from "vitest";
import { filterArticlesByQuery } from "@/features/search/search.utils";
import type { Article } from "@/types";

const MOCK_ARTICLES: Article[] = [
  {
    id: "a1",
    slug: "privacy-law-youth",
    title: "Youth Push for Strong Privacy Law",
    titleHi: "मज़बूत डेटा प्राइवेसी कानून के लिए युवाओं की आवाज़",
    excerpt: "Parliament debates digital privacy safeguards.",
    excerptHi: "संसद में डिजिटल प्राइवेसी सुरक्षा पर बहस।",
    body: ["Full body."],
    bodyHi: "<p>डेटा प्राइवेसी पर विस्तृत रिपोर्ट।</p>",
    category: "politiq",
    tag: "Parliament",
    author: { name: "Aanya Sharma", avatar: "/a.svg" },
    authorHi: "आन्या शर्मा",
    readTimeMinutes: 5,
    publishedAt: "2026-11-30T10:00:00+05:30",
    heroImage: { src: "/h.svg", alt: "H", focalPoint: { x: 50, y: 50 } },
    thumbnail: { src: "/t.svg", alt: "T" },
    isFeatured: true,
    featuredOrder: 1,
    status: "published",
  },
  {
    id: "a2",
    slug: "upi-privacy-mention",
    title: "UPI Credit Rules Updated for Young Spenders",
    excerpt: "New consent rules protect consumer privacy across fintech apps.",
    body: ["Body text."],
    category: "hisaab-kitaab",
    tag: "Finance",
    author: { name: "Rohan Kulkarni", avatar: "/r.svg" },
    readTimeMinutes: 4,
    publishedAt: "2026-11-29T10:00:00+05:30",
    heroImage: { src: "/h2.svg", alt: "H2", focalPoint: { x: 50, y: 50 } },
    thumbnail: { src: "/t2.svg", alt: "T2" },
    isFeatured: false,
    featuredOrder: 0,
    status: "published",
  },
  {
    id: "a3",
    slug: "draft-story",
    title: "Unpublished Privacy Draft",
    excerpt: "Draft story should never appear in search results.",
    body: ["Draft."],
    category: "politiq",
    author: { name: "Editor", avatar: "/e.svg" },
    readTimeMinutes: 2,
    publishedAt: "2026-11-28T10:00:00+05:30",
    heroImage: { src: "/h3.svg", alt: "H3", focalPoint: { x: 50, y: 50 } },
    thumbnail: { src: "/t3.svg", alt: "T3" },
    isFeatured: false,
    featuredOrder: 0,
    status: "draft",
  },
];

describe("filterArticlesByQuery", () => {
  it("returns empty array for empty or whitespace queries", () => {
    expect(filterArticlesByQuery(MOCK_ARTICLES, "")).toEqual([]);
    expect(filterArticlesByQuery(MOCK_ARTICLES, "   ")).toEqual([]);
  });

  it("ranks title matches above excerpt-only matches and excludes drafts", () => {
    const results = filterArticlesByQuery(MOCK_ARTICLES, "privacy");
    expect(results.map((a) => a.id)).toEqual(["a1", "a2"]);
  });

  it("matches tags, multi-word queries, and Hindi localized fields", () => {
    expect(filterArticlesByQuery(MOCK_ARTICLES, "Parliament").map((a) => a.id)).toEqual(["a1"]);
    expect(filterArticlesByQuery(MOCK_ARTICLES, "youth law").map((a) => a.id)).toEqual(["a1"]);
    expect(
      filterArticlesByQuery(MOCK_ARTICLES, "प्राइवेसी", { locale: "hi" }).map((a) => a.id)
    ).toEqual(["a1"]);
    expect(filterArticlesByQuery(MOCK_ARTICLES, "UPI", { locale: "hi" })).toEqual([]);
  });

  it("respects result limit when specified", () => {
    expect(filterArticlesByQuery(MOCK_ARTICLES, "privacy", { limit: 1 })).toHaveLength(1);
  });
});
