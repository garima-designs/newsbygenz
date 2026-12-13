import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { hasEnglishTranslation, hasHindiTranslation } from "@/i18n/localized";
import { SITE_CONFIG } from "@/lib/site.config";
import * as cachedContent from "@/services/cachedContent";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (process.env.NODE_ENV !== "test") {
    await connection();
  }
  const [articles, categories, siteSettings] = await Promise.all([
    cachedContent.getCachedLatestArticles(200),
    cachedContent.getCachedActiveCategories(),
    typeof cachedContent.getCachedSiteSettings === "function"
      ? cachedContent.getCachedSiteSettings().catch(() => null)
      : Promise.resolve(null),
  ]);
  const indexAutoTranslated = Boolean(siteSettings?.translation?.indexAutoTranslated);
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: SITE_CONFIG.url,
      lastModified: now,
      changeFrequency: "hourly",
      priority: 1,
      alternates: {
        languages: {
          "en-IN": SITE_CONFIG.url,
          "hi-IN": `${SITE_CONFIG.url}?lang=hi`,
        },
      },
    },
    {
      url: `${SITE_CONFIG.url}/about`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
      alternates: {
        languages: {
          "en-IN": `${SITE_CONFIG.url}/about`,
          "hi-IN": `${SITE_CONFIG.url}/about?lang=hi`,
        },
      },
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

  const categoryRoutes: MetadataRoute.Sitemap = categories.flatMap((category) => [
    {
      url: `${SITE_CONFIG.url}/${category.slug}`,
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: 0.7,
      alternates: {
        languages: {
          "en-IN": `${SITE_CONFIG.url}/${category.slug}`,
          "hi-IN": `${SITE_CONFIG.url}/${category.slug}?lang=hi`,
        },
      },
    },
    {
      url: `${SITE_CONFIG.url}/${category.slug}?lang=hi`,
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: 0.6,
    },
  ]);

  const articleRoutes: MetadataRoute.Sitemap = articles.flatMap((article) => {
    const enMeta = article.translations?.en;
    const hiMeta = article.translations?.hi;
    const enIndexable =
      hasEnglishTranslation(article) &&
      (indexAutoTranslated || enMeta?.source !== "auto" || Boolean(enMeta?.reviewed));
    const hiIndexable =
      hasHindiTranslation(article) &&
      (indexAutoTranslated || hiMeta?.source !== "auto" || Boolean(hiMeta?.reviewed));

    const baseUrl = `${SITE_CONFIG.url}/article/${article.slug}`;
    const hiUrl = `${baseUrl}?lang=hi`;
    const lastModified = new Date(article.publishedAt);
    const entries: MetadataRoute.Sitemap = [];

    if (enIndexable) {
      entries.push({
        url: baseUrl,
        lastModified,
        changeFrequency: "weekly",
        priority: 0.6,
        ...(hiIndexable
          ? {
              alternates: {
                languages: {
                  "en-IN": baseUrl,
                  "hi-IN": hiUrl,
                },
              },
            }
          : {}),
      });
    }

    if (hiIndexable) {
      entries.push({
        url: hiUrl,
        lastModified,
        changeFrequency: "weekly",
        priority: 0.6,
        ...(enIndexable
          ? {
              alternates: {
                languages: {
                  "en-IN": baseUrl,
                  "hi-IN": hiUrl,
                },
              },
            }
          : {}),
      });
    }

    return entries;
  });

  return [...staticRoutes, ...categoryRoutes, ...articleRoutes];
}
