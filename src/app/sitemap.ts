import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { SITE_CONFIG } from "@/lib/site.config";
import { getCachedActiveCategories, getCachedLatestArticles } from "@/services/cachedContent";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (process.env.NODE_ENV !== "test") {
    await connection();
  }
  const [articles, categories] = await Promise.all([
    getCachedLatestArticles(200),
    getCachedActiveCategories(),
  ]);
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: SITE_CONFIG.url,
      lastModified: now,
      changeFrequency: "hourly",
      priority: 1,
    },
    {
      url: `${SITE_CONFIG.url}/about`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${SITE_CONFIG.url}/contact`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${SITE_CONFIG.url}/tips`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${SITE_CONFIG.url}/staff`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${SITE_CONFIG.url}/careers`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${SITE_CONFIG.url}/privacy`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${SITE_CONFIG.url}/terms`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];

  const categoryRoutes: MetadataRoute.Sitemap = categories.map((category) => ({
    url: `${SITE_CONFIG.url}/${category.slug}`,
    lastModified: now,
    changeFrequency: "daily",
    priority: 0.7,
  }));

  const articleRoutes: MetadataRoute.Sitemap = articles.map((article) => {
    const hasHindi = Boolean(
      (article.translations?.hi?.title || article.titleHi)?.trim() &&
      (article.translations?.hi?.body || article.bodyHi)?.trim()
    );
    return {
      url: `${SITE_CONFIG.url}/article/${article.slug}`,
      lastModified: new Date(article.publishedAt),
      changeFrequency: "weekly",
      priority: 0.6,
      ...(hasHindi
        ? {
            alternates: {
              languages: {
                "en-IN": `${SITE_CONFIG.url}/article/${article.slug}`,
                "hi-IN": `${SITE_CONFIG.url}/article/${article.slug}?lang=hi`,
              },
            },
          }
        : {}),
    };
  });

  return [...staticRoutes, ...categoryRoutes, ...articleRoutes];
}
