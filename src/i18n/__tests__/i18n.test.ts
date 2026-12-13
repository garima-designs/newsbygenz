import { describe, expect, it } from "vitest";
import { DEFAULT_LOCALE, getLocaleTag, resolveLocale } from "@/i18n/config";
import { localized } from "@/i18n/localized";
import { formatMessage, getMessages } from "@/i18n/messages";
import type { Article, Show, Video } from "@/types";

const BASE_ARTICLE: Article = {
  id: "art-test",
  slug: "test-article",
  title: "English Title",
  titleHi: "हिन्दी शीर्षक",
  titleHighlight: "English",
  titleHighlightHi: "हिन्दी",
  excerpt: "English excerpt",
  excerptHi: "हिन्दी सारांश",
  body: ["Paragraph one."],
  category: "politiq",
  tag: "Parliament",
  tagHi: "संसद",
  author: { name: "Aanya Sharma", avatar: "/mock/authors/aanya-sharma.svg" },
  authorHi: "आन्या शर्मा",
  readTimeMinutes: 5,
  publishedAt: "2026-11-30T08:30:00+05:30",
  heroImage: { src: "/hero.svg", alt: "Hero", focalPoint: { x: 50, y: 50 } },
  thumbnail: { src: "/thumb.svg", alt: "Thumb" },
  isFeatured: false,
  featuredOrder: 0,
  status: "published",
};

describe("i18n locale resolution", () => {
  it("resolves en/hi cookies cleanly and falls back to default", () => {
    expect(resolveLocale(undefined)).toBe(DEFAULT_LOCALE);
    expect(resolveLocale(null)).toBe("en");
    expect(resolveLocale("")).toBe("en");
    expect(resolveLocale("fr")).toBe("en");
    expect(resolveLocale("en")).toBe("en");
    expect(resolveLocale("hi")).toBe("hi");
    expect(resolveLocale("HI")).toBe("hi");
    expect(resolveLocale("hi-IN")).toBe("hi");
  });

  it("maps internal locales to regional Intl tags", () => {
    expect(getLocaleTag("en")).toBe("en-IN");
    expect(getLocaleTag("hi")).toBe("hi-IN");
  });

  it("loads dictionaries and formats placeholder strings", () => {
    expect(getMessages("en").sections.latest.title).toBe("Latest News");
    expect(getMessages("hi").sections.latest.title).toBe("ताज़ा खबरें");
    expect(formatMessage("Slide {index} of {total}", { index: 2, total: 4 })).toBe("Slide 2 of 4");
  });
});

describe("localized content helper", () => {
  it("returns Hindi fields when locale is hi and falls back to English when missing", () => {
    expect(localized(BASE_ARTICLE, "en")).toEqual({
      title: "English Title",
      titleHighlight: "English",
      excerpt: "English excerpt",
      bodyHtml: "",
      authorName: "Aanya Sharma",
      tag: "Parliament",
    });

    expect(localized(BASE_ARTICLE, "hi")).toEqual({
      title: "हिन्दी शीर्षक",
      titleHighlight: "हिन्दी",
      excerpt: "हिन्दी सारांश",
      bodyHtml: "",
      authorName: "आन्या शर्मा",
      tag: "संसद",
    });

    const partialArticle: Article = {
      ...BASE_ARTICLE,
      titleHi: undefined,
      excerptHi: undefined,
      authorHi: undefined,
      tagHi: undefined,
    };
    expect(localized(partialArticle, "hi")).toEqual({
      title: "English Title",
      titleHighlight: "English",
      excerpt: "English excerpt",
      bodyHtml: "",
      authorName: "Aanya Sharma",
      tag: "संसद",
    });

    const unmappedTagArticle: Article = {
      ...partialArticle,
      tag: "Unmapped Beat",
    };
    expect(localized(unmappedTagArticle, "hi").tag).toBe("Unmapped Beat");
  });

  it("localizes Show and Video items with fallback", () => {
    const show: Show = {
      id: "s1",
      slug: "show-1",
      title: "Bro, Simple Bol",
      titleHi: "भाई, सीधे बोल",
      coverImage: "/s.svg",
      gradient: "show-gradient-purple",
      order: 1,
    };
    expect(localized(show, "hi").title).toBe("भाई, सीधे बोल");
    expect(localized({ ...show, titleHi: undefined }, "hi").title).toBe("Bro, Simple Bol");

    const video: Video = {
      id: "v1",
      slug: "vid-1",
      title: "Campus Talk",
      titleHi: "कैंपस टॉक",
      tag: "DEEP DIVE",
      thumbnail: "/v.svg",
      youtubeUrl: "https://youtube.com/watch?v=1",
    };
    expect(localized(video, "hi")).toEqual({ title: "कैंपस टॉक", tag: "DEEP DIVE" });
  });
});
