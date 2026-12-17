import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import { buildCloudinaryUrl, CLOUDINARY_WIDTHS } from "@/lib/cloudinary";
import {
  buildBilingualAlternates,
  buildStaticPageMetadata,
  resolveMetadataLocale,
  serializeJsonLd,
} from "@/lib/seo";
import { SITE_CONFIG } from "@/lib/site.config";
import { proxy } from "@/proxy";
import type { Article } from "@/types";

describe("Production Technical SEO, Sitemaps & Performance Guards", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("canonicalizes SITE_CONFIG.url onto https://khabarbygenz.com and emits valid robots.txt", () => {
    expect(SITE_CONFIG.url).toBe("https://khabarbygenz.com");

    const rules = robots();
    const rule = Array.isArray(rules.rules) ? rules.rules[0] : rules.rules;
    expect(rule?.allow).toEqual(
      expect.arrayContaining(["/", "/_next/static/", "/_next/image/", "/brand/", "/uploads/"])
    );
    expect(rule?.disallow).toEqual(
      expect.arrayContaining(["/admin", "/admin/", "/api/", "/saved", "/search", "/style-guide"])
    );
    expect(rules.sitemap).toEqual([
      "https://khabarbygenz.com/sitemap.xml",
      "https://khabarbygenz.com/sitemaps/news.xml",
    ]);
  });

  it("issues 301 permanent redirects from khabarbygenz.in and www variants onto https://khabarbygenz.com", async () => {
    for (const host of ["www.khabarbygenz.com", "khabarbygenz.in", "www.khabarbygenz.in"]) {
      const req = new NextRequest(`https://${host}/article/sample-story?lang=hi`, {
        headers: { host },
      });
      const res = await proxy(req);
      expect(res.status).toBe(301);
      expect(res.headers.get("location")).toBe(
        "https://khabarbygenz.com/article/sample-story?lang=hi"
      );
    }
  });

  it("builds bilingual canonical/hreflang metadata and safely escapes JSON-LD", () => {
    expect(resolveMetadataLocale("hi")).toBe("hi");
    expect(resolveMetadataLocale(undefined)).toBe("en");

    const enAlt = buildBilingualAlternates("/politiq", "en");
    expect(enAlt.canonical).toBe("https://khabarbygenz.com/politiq");
    expect(enAlt.languages).toEqual({
      "en-IN": "https://khabarbygenz.com/politiq",
      "hi-IN": "https://khabarbygenz.com/politiq?lang=hi",
      "x-default": "https://khabarbygenz.com/politiq",
    });

    const hiMeta = buildStaticPageMetadata({
      pathname: "/about",
      title: "हमारे बारे में",
      description: "खबर बाय GenZ परिचय",
      lang: "hi",
    });
    expect(hiMeta.alternates?.canonical).toBe("https://khabarbygenz.com/about?lang=hi");
    expect(hiMeta.robots).toBeUndefined();

    const noIndexMeta = buildStaticPageMetadata({
      pathname: "/search",
      title: "Search",
      description: "Search page",
      noIndex: true,
    });
    expect(noIndexMeta.robots).toEqual({ index: false, follow: true });

    const serialized = serializeJsonLd({ headline: "A </script><script>alert(1)</script> B" });
    expect(serialized).not.toContain("</script>");
    expect(serialized).toContain("\\u003c/script>");
  });

  it("generates segmented XML sitemaps and a strict 48-hour Google News sitemap on .com", async () => {
    const now = Date.now();
    const recentIso = new Date(now - 2 * 60 * 60 * 1000).toISOString();
    const staleIso = new Date(now - 72 * 60 * 60 * 1000).toISOString();

    vi.resetModules();
    vi.doMock("@/services/cachedContent", () => ({
      getCachedSiteSettings: async () => ({
        translation: { indexAutoTranslated: false },
      }),
      getCachedActiveCategories: async () => [
        { id: "politiq", slug: "politiq", label: "PolitiQ", description: "Politics & Governance" },
      ],
      getCachedApprovedTeamMembers: async () => [
        { slug: "anushka-roy-choudhary", name: "Anushka Roy Choudhary" },
      ],
      getCachedShows: async () => [{ slug: "campus-desk", title: "Campus Desk", published: true }],
      getCachedSitemapArticles: async () => [
        {
          slug: "fresh-budget-policy-report",
          category: "politiq",
          title: "Fresh Budget & Policy Report",
          titleHi: "ताज़ा बजट और नीति रिपोर्ट",
          publishedAt: recentIso,
          updatedAt: recentIso,
          authorSlug: "anushka-roy-choudhary",
          enIndexable: true,
          hiIndexable: true,
        },
        {
          slug: "archive-story-72h",
          category: "politiq",
          title: "Archive Story Over 48 Hours",
          titleHi: "",
          publishedAt: staleIso,
          updatedAt: staleIso,
          authorSlug: "anushka-roy-choudhary",
          enIndexable: true,
          hiIndexable: false,
        },
      ],
    }));

    const {
      buildSitemapIndexXml,
      buildPagesSitemapXml,
      buildCategoriesSitemapXml,
      buildArticlesSitemapXml,
      buildAuthorsSitemapXml,
      buildNewsSitemapXml,
    } = await import("@/server/services/sitemaps.service");

    const indexXml = await buildSitemapIndexXml();
    expect(indexXml).toContain("<sitemapindex");
    expect(indexXml).toContain("https://khabarbygenz.com/sitemaps/news.xml");
    expect(indexXml).toContain("https://khabarbygenz.com/sitemaps/articles-en.xml");
    expect(indexXml).not.toContain("khabarbygenz.in");

    const [pagesXml, catsXml, enArticlesXml, hiArticlesXml, authorsXml, newsXml] =
      await Promise.all([
        buildPagesSitemapXml(),
        buildCategoriesSitemapXml(),
        buildArticlesSitemapXml("en"),
        buildArticlesSitemapXml("hi"),
        buildAuthorsSitemapXml(),
        buildNewsSitemapXml(),
      ]);

    expect(pagesXml).toContain("<loc>https://khabarbygenz.com/shows/campus-desk</loc>");
    expect(catsXml).toContain("<loc>https://khabarbygenz.com/politiq</loc>");
    expect(enArticlesXml).toContain(
      "<loc>https://khabarbygenz.com/article/fresh-budget-policy-report</loc>"
    );
    expect(enArticlesXml).toContain(
      "<loc>https://khabarbygenz.com/article/archive-story-72h</loc>"
    );
    expect(hiArticlesXml).toContain(
      "<loc>https://khabarbygenz.com/article/fresh-budget-policy-report?lang=hi</loc>"
    );
    expect(hiArticlesXml).not.toContain("archive-story-72h");
    expect(authorsXml).toContain(
      "<loc>https://khabarbygenz.com/author/anushka-roy-choudhary</loc>"
    );

    expect(newsXml).toContain('xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"');
    expect(newsXml).toContain("Fresh Budget &amp; Policy Report");
    expect(newsXml).toContain("ताज़ा बजट और नीति रिपोर्ट");
    expect(newsXml).toContain("<news:language>en</news:language>");
    expect(newsXml).toContain("<news:language>hi</news:language>");
    expect(newsXml).not.toContain("archive-story-72h");

    vi.doUnmock("@/services/cachedContent");
  });

  it("strips heavy body HTML in toArticleCardSummary and configures responsive Cloudinary URLs", async () => {
    const { toArticleCardSummary } = await import("@/services/cachedContent");
    const sample: Article = {
      id: "art-1",
      slug: "heavy-longform-story",
      category: "politiq",
      tag: "Policy",
      title: "Heavy Longform Story",
      excerpt: "Concise standfirst.",
      excerptHi: "संक्षिप्त सारांश।",
      body: ["Paragraph one ".repeat(500)],
      bodyHtml: `<p>${"Long body text ".repeat(1000)}</p>`,
      bodyHi: `<p>${"लंबा लेख ".repeat(500)}</p>`,
      author: {
        name: "Anushka Roy Choudhary",
        slug: "anushka-roy-choudhary",
        avatar: "/brand/logo-app-icon.png",
        bio: "Detailed reporter bio that cards do not need",
      },
      publishedAt: "2026-12-16T10:00:00.000Z",
      readTimeMinutes: 8,
      status: "published",
      isFeatured: true,
      featuredOrder: 1,
      thumbnail: {
        src: "https://res.cloudinary.com/demo/image/upload/v1/hero.jpg",
        alt: "Hero alt",
      },
      heroImage: {
        src: "https://res.cloudinary.com/demo/image/upload/v1/hero.jpg",
        alt: "Hero alt",
        focalPoint: { x: 50, y: 35 },
        width: 1600,
        height: 900,
      },
      translations: {
        en: {
          title: "Heavy Longform Story",
          standfirst: "Concise standfirst.",
          body: `<p>${"Long body text ".repeat(1000)}</p>`,
          source: "manual",
          reviewed: true,
        },
        hi: {
          title: "लंबी रिपोर्ट",
          standfirst: "संक्षिप्त सारांश।",
          body: `<p>${"लंबा लेख ".repeat(500)}</p>`,
          source: "manual",
          reviewed: true,
        },
      },
    };

    const slim = toArticleCardSummary(sample);
    expect(slim.body).toEqual(["1"]);
    expect(slim.bodyHtml).toBe("");
    expect(slim.bodyHi).toBe("");
    expect(slim.author.bio).toBe("");
    expect(slim.translations?.en?.body).toBe("1");
    expect(slim.translations?.hi?.body).toBe("1");
    expect(slim.heroImage.width).toBe(1600);
    expect(slim.heroImage.height).toBe(900);

    expect(CLOUDINARY_WIDTHS).toContain(320);
    expect(CLOUDINARY_WIDTHS).toContain(1600);
    expect(
      buildCloudinaryUrl("https://res.cloudinary.com/demo/image/upload/v1/hero.jpg", 450)
    ).toContain("f_auto,q_auto,c_limit,w_480");
  });

  it("invalidates sitemaps, feeds, category, and author paths when articles change", async () => {
    const revalidateTagMock = vi.fn();
    const revalidatePathMock = vi.fn();
    vi.stubEnv("NODE_ENV", "production");
    vi.resetModules();
    vi.doMock("next/cache", () => ({
      revalidateTag: revalidateTagMock,
      revalidatePath: revalidatePathMock,
      cacheTag: vi.fn(),
      cacheLife: vi.fn(),
    }));

    const { invalidateContentTags } = await import("@/server/services/revalidate");
    invalidateContentTags({
      slug: "fresh-budget-policy-report",
      category: "politiq",
      authorSlug: "anushka-roy-choudhary",
    });

    expect(revalidateTagMock).toHaveBeenCalledWith("sitemaps", { expire: 0 });
    expect(revalidateTagMock).toHaveBeenCalledWith("articles", { expire: 0 });
    expect(revalidatePathMock).toHaveBeenCalledWith("/sitemap.xml");
    expect(revalidatePathMock).toHaveBeenCalledWith("/sitemaps/news.xml");
    expect(revalidatePathMock).toHaveBeenCalledWith("/rss.xml");
    expect(revalidatePathMock).toHaveBeenCalledWith("/article/fresh-budget-policy-report");
    expect(revalidatePathMock).toHaveBeenCalledWith("/author/anushka-roy-choudhary");

    vi.doUnmock("next/cache");
  });
});
