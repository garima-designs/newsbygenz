import { SITE_CONFIG } from "@/lib/site.config";
import type { SitemapArticleEntry } from "@/server/repositories/mongoArticles.repository";
import {
  getCachedActiveCategories,
  getCachedApprovedTeamMembers,
  getCachedShows,
  getCachedSiteSettings,
  getCachedSitemapArticles,
} from "@/services/cachedContent";

const STATIC_SITE_LASTMOD = "2026-12-01T00:00:00.000Z";
const NEWS_WINDOW_MS = 48 * 60 * 60 * 1000;

export const SITEMAP_XML_HEADERS = {
  "content-type": "application/xml; charset=utf-8",
  "cache-control": "public, s-maxage=300, stale-while-revalidate=600",
} as const;

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function renderAlternateLinks(links: Array<{ hreflang: string; href: string }>): string {
  return links
    .map(
      (link) =>
        `    <xhtml:link rel="alternate" hreflang="${escapeXml(link.hreflang)}" href="${escapeXml(link.href)}" />`
    )
    .join("\n");
}

function renderUrlEntry(entry: {
  loc: string;
  lastmod?: string;
  changefreq?: string;
  priority?: number;
  alternates?: Array<{ hreflang: string; href: string }>;
}): string {
  const parts = ["  <url>", `    <loc>${escapeXml(entry.loc)}</loc>`];
  if (entry.alternates && entry.alternates.length > 0) {
    parts.push(renderAlternateLinks(entry.alternates));
  }
  if (entry.lastmod) parts.push(`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`);
  if (entry.changefreq) parts.push(`    <changefreq>${escapeXml(entry.changefreq)}</changefreq>`);
  if (typeof entry.priority === "number") {
    parts.push(`    <priority>${entry.priority.toFixed(1)}</priority>`);
  }
  parts.push("  </url>");
  return parts.join("\n");
}

function wrapUrlset(
  entries: string[],
  extraNamespaces = 'xmlns:xhtml="http://www.w3.org/1999/xhtml"'
): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" ${extraNamespaces}>`,
    ...entries,
    "</urlset>",
  ].join("\n");
}

async function loadSitemapArticles(): Promise<SitemapArticleEntry[]> {
  const settings = await getCachedSiteSettings().catch(() => null);
  const indexAutoTranslated = Boolean(settings?.translation?.indexAutoTranslated);
  return getCachedSitemapArticles(indexAutoTranslated);
}

function latestTimestamp(items: Array<{ updatedAt?: string; publishedAt?: string }>): string {
  let maxMs = 0;
  for (const item of items) {
    const t = new Date(item.updatedAt || item.publishedAt || 0).getTime();
    if (Number.isFinite(t) && t > maxMs) maxMs = t;
  }
  return maxMs > 0 ? new Date(maxMs).toISOString() : STATIC_SITE_LASTMOD;
}

export async function buildSitemapIndexXml(): Promise<string> {
  const articles = await loadSitemapArticles();
  const latestMod = latestTimestamp(articles);
  const latestNewsMod =
    latestTimestamp(
      articles.filter((a) => Date.now() - new Date(a.publishedAt).getTime() <= NEWS_WINDOW_MS)
    ) || latestMod;

  const sitemaps = [
    { loc: `${SITE_CONFIG.url}/sitemaps/pages.xml`, lastmod: latestMod },
    { loc: `${SITE_CONFIG.url}/sitemaps/categories.xml`, lastmod: latestMod },
    { loc: `${SITE_CONFIG.url}/sitemaps/articles-en.xml`, lastmod: latestMod },
    { loc: `${SITE_CONFIG.url}/sitemaps/articles-hi.xml`, lastmod: latestMod },
    { loc: `${SITE_CONFIG.url}/sitemaps/authors.xml`, lastmod: latestMod },
    { loc: `${SITE_CONFIG.url}/sitemaps/news.xml`, lastmod: latestNewsMod },
  ];

  const blocks = sitemaps.map((sm) =>
    [
      "  <sitemap>",
      `    <loc>${escapeXml(sm.loc)}</loc>`,
      `    <lastmod>${escapeXml(sm.lastmod)}</lastmod>`,
      "  </sitemap>",
    ].join("\n")
  );

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...blocks,
    "</sitemapindex>",
  ].join("\n");
}

export async function buildPagesSitemapXml(): Promise<string> {
  const [articles, shows] = await Promise.all([
    loadSitemapArticles(),
    getCachedShows().catch(() => []),
  ]);
  const feedLastMod = latestTimestamp(articles);

  const pages: Array<{
    path: string;
    lastmod: string;
    changefreq: string;
    priority: number;
    bilingual?: boolean;
  }> = [
    { path: "", lastmod: feedLastMod, changefreq: "hourly", priority: 1.0, bilingual: true },
    { path: "/latest", lastmod: feedLastMod, changefreq: "hourly", priority: 0.9, bilingual: true },
    {
      path: "/shows",
      lastmod: STATIC_SITE_LASTMOD,
      changefreq: "weekly",
      priority: 0.7,
      bilingual: true,
    },
    {
      path: "/originals",
      lastmod: STATIC_SITE_LASTMOD,
      changefreq: "weekly",
      priority: 0.7,
      bilingual: true,
    },
    {
      path: "/about",
      lastmod: STATIC_SITE_LASTMOD,
      changefreq: "monthly",
      priority: 0.7,
      bilingual: true,
    },
    {
      path: "/our-team",
      lastmod: STATIC_SITE_LASTMOD,
      changefreq: "monthly",
      priority: 0.6,
      bilingual: true,
    },
    {
      path: "/contact",
      lastmod: STATIC_SITE_LASTMOD,
      changefreq: "monthly",
      priority: 0.5,
      bilingual: true,
    },
    {
      path: "/tips",
      lastmod: STATIC_SITE_LASTMOD,
      changefreq: "monthly",
      priority: 0.5,
      bilingual: true,
    },
    {
      path: "/careers",
      lastmod: STATIC_SITE_LASTMOD,
      changefreq: "monthly",
      priority: 0.5,
      bilingual: true,
    },
    {
      path: "/privacy",
      lastmod: STATIC_SITE_LASTMOD,
      changefreq: "yearly",
      priority: 0.3,
      bilingual: false,
    },
    {
      path: "/terms",
      lastmod: STATIC_SITE_LASTMOD,
      changefreq: "yearly",
      priority: 0.3,
      bilingual: false,
    },
  ];

  for (const show of shows) {
    if (show.published === false || !show.slug) continue;
    pages.push({
      path: `/shows/${show.slug}`,
      lastmod: STATIC_SITE_LASTMOD,
      changefreq: "weekly",
      priority: 0.6,
      bilingual: true,
    });
  }

  const urls: string[] = [];
  for (const page of pages) {
    const enLoc = page.path ? `${SITE_CONFIG.url}${page.path}` : SITE_CONFIG.url;
    const hiLoc = `${enLoc}?lang=hi`;
    const alternates = page.bilingual
      ? [
          { hreflang: "en-IN", href: enLoc },
          { hreflang: "hi-IN", href: hiLoc },
          { hreflang: "x-default", href: enLoc },
        ]
      : undefined;

    urls.push(
      renderUrlEntry({
        loc: enLoc,
        lastmod: page.lastmod,
        changefreq: page.changefreq,
        priority: page.priority,
        alternates,
      })
    );
    if (page.bilingual) {
      urls.push(
        renderUrlEntry({
          loc: hiLoc,
          lastmod: page.lastmod,
          changefreq: page.changefreq,
          priority: Math.max(0.3, page.priority - 0.1),
          alternates,
        })
      );
    }
  }

  return wrapUrlset(urls);
}

export async function buildCategoriesSitemapXml(): Promise<string> {
  const [categories, articles] = await Promise.all([
    getCachedActiveCategories(),
    loadSitemapArticles(),
  ]);
  const fallbackMod = latestTimestamp(articles);

  const byCategoryLastMod = new Map<string, string>();
  for (const a of articles) {
    const prev = byCategoryLastMod.get(a.category);
    const candidate = a.updatedAt || a.publishedAt;
    if (!prev || new Date(candidate).getTime() > new Date(prev).getTime()) {
      byCategoryLastMod.set(a.category, candidate);
    }
  }

  const urls: string[] = [];
  for (const cat of categories) {
    if (cat.showInNav === false && cat.showOnHomepage === false) continue;
    const lastmod = byCategoryLastMod.get(cat.slug) || fallbackMod;
    const enLoc = `${SITE_CONFIG.url}/${cat.slug}`;
    const hiLoc = `${enLoc}?lang=hi`;
    const alternates = [
      { hreflang: "en-IN", href: enLoc },
      { hreflang: "hi-IN", href: hiLoc },
      { hreflang: "x-default", href: enLoc },
    ];
    urls.push(
      renderUrlEntry({ loc: enLoc, lastmod, changefreq: "daily", priority: 0.8, alternates })
    );
    urls.push(
      renderUrlEntry({ loc: hiLoc, lastmod, changefreq: "daily", priority: 0.7, alternates })
    );
  }

  return wrapUrlset(urls);
}

export async function buildArticlesSitemapXml(lang: "en" | "hi"): Promise<string> {
  const articles = await loadSitemapArticles();
  const urls: string[] = [];

  for (const article of articles) {
    const eligible = lang === "en" ? article.enIndexable : article.hiIndexable;
    if (!eligible) continue;

    const enLoc = `${SITE_CONFIG.url}/article/${article.slug}`;
    const hiLoc = `${enLoc}?lang=hi`;
    const loc = lang === "hi" ? hiLoc : enLoc;
    const lastmod = article.updatedAt || article.publishedAt;
    const alternates =
      article.enIndexable && article.hiIndexable
        ? [
            { hreflang: "en-IN", href: enLoc },
            { hreflang: "hi-IN", href: hiLoc },
            { hreflang: "x-default", href: enLoc },
          ]
        : undefined;

    urls.push(
      renderUrlEntry({
        loc,
        lastmod,
        changefreq: "weekly",
        priority: 0.7,
        alternates,
      })
    );
  }

  return wrapUrlset(urls);
}

export async function buildAuthorsSitemapXml(): Promise<string> {
  const [members, articles] = await Promise.all([
    getCachedApprovedTeamMembers(),
    loadSitemapArticles(),
  ]);
  const byAuthorLastMod = new Map<string, string>();
  for (const a of articles) {
    if (!a.authorSlug) continue;
    const prev = byAuthorLastMod.get(a.authorSlug);
    const candidate = a.updatedAt || a.publishedAt;
    if (!prev || new Date(candidate).getTime() > new Date(prev).getTime()) {
      byAuthorLastMod.set(a.authorSlug, candidate);
    }
  }

  const urls = members.map((member) => {
    const enLoc = `${SITE_CONFIG.url}/author/${member.slug}`;
    const hiLoc = `${enLoc}?lang=hi`;
    const lastmod = byAuthorLastMod.get(member.slug) || STATIC_SITE_LASTMOD;
    const alternates = [
      { hreflang: "en-IN", href: enLoc },
      { hreflang: "hi-IN", href: hiLoc },
      { hreflang: "x-default", href: enLoc },
    ];
    return renderUrlEntry({
      loc: enLoc,
      lastmod,
      changefreq: "weekly",
      priority: 0.6,
      alternates,
    });
  });

  return wrapUrlset(urls);
}

export async function buildNewsSitemapXml(): Promise<string> {
  const articles = await loadSitemapArticles();
  const nowMs = Date.now();
  const cutoffMs = nowMs - NEWS_WINDOW_MS;

  const entries: string[] = [];
  for (const article of articles) {
    const pubMs = new Date(article.publishedAt).getTime();
    if (!Number.isFinite(pubMs) || pubMs < cutoffMs || pubMs > nowMs) continue;
    const pubIso = new Date(pubMs).toISOString();

    if (article.enIndexable && article.title) {
      entries.push(
        [
          "  <url>",
          `    <loc>${escapeXml(`${SITE_CONFIG.url}/article/${article.slug}`)}</loc>`,
          "    <news:news>",
          "      <news:publication>",
          `        <news:name>${escapeXml(SITE_CONFIG.name)}</news:name>`,
          "        <news:language>en</news:language>",
          "      </news:publication>",
          `      <news:publication_date>${escapeXml(pubIso)}</news:publication_date>`,
          `      <news:title>${escapeXml(article.title)}</news:title>`,
          "    </news:news>",
          "  </url>",
        ].join("\n")
      );
    }

    if (article.hiIndexable && article.titleHi && entries.length < 1000) {
      entries.push(
        [
          "  <url>",
          `    <loc>${escapeXml(`${SITE_CONFIG.url}/article/${article.slug}?lang=hi`)}</loc>`,
          "    <news:news>",
          "      <news:publication>",
          `        <news:name>${escapeXml(SITE_CONFIG.name)}</news:name>`,
          "        <news:language>hi</news:language>",
          "      </news:publication>",
          `      <news:publication_date>${escapeXml(pubIso)}</news:publication_date>`,
          `      <news:title>${escapeXml(article.titleHi)}</news:title>`,
          "    </news:news>",
          "  </url>",
        ].join("\n")
      );
    }

    if (entries.length >= 1000) break;
  }

  return wrapUrlset(entries, 'xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"');
}
