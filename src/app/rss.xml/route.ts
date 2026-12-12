import { NextResponse } from "next/server";
import { resolveLocale } from "@/i18n/config";
import { localized } from "@/i18n/localized";
import { getMessages } from "@/i18n/messages";
import { resolveCategoryDisplayName } from "@/lib/categories.config";
import { SITE_CONFIG } from "@/lib/site.config";
import { getCachedActiveCategories, getCachedLatestArticles } from "@/services/cachedContent";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const locale = resolveLocale(searchParams.get("lang"));
  const messages = getMessages(locale);
  const [articles, activeCats] = await Promise.all([
    getCachedLatestArticles(50, locale),
    getCachedActiveCategories(),
  ]);

  const itemsXml = articles
    .map((a) => {
      const loc = localized(a, locale);
      const catLabel = resolveCategoryDisplayName(
        a.category,
        locale,
        activeCats,
        messages.categories
      );
      const link =
        locale === "hi"
          ? `${SITE_CONFIG.url}/article/${a.slug}?lang=hi`
          : `${SITE_CONFIG.url}/article/${a.slug}`;
      return [
        "    <item>",
        `      <title>${escapeXml(loc.title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <description>${escapeXml(loc.excerpt)}</description>`,
        `      <category>${escapeXml(catLabel)}</category>`,
        `      <pubDate>${new Date(a.publishedAt).toUTCString()}</pubDate>`,
        "    </item>",
      ].join("\n");
    })
    .join("\n");

  const selfHref =
    locale === "hi" ? `${SITE_CONFIG.url}/rss.xml?lang=hi` : `${SITE_CONFIG.url}/rss.xml`;
  const feedDescription = locale === "hi" ? messages.footer.description : SITE_CONFIG.description;

  const xml = `<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(SITE_CONFIG.name)}</title>
    <link>${escapeXml(locale === "hi" ? `${SITE_CONFIG.url}?lang=hi` : SITE_CONFIG.url)}</link>
    <description>${escapeXml(feedDescription)}</description>
    <language>${locale === "hi" ? "hi-in" : "en-in"}</language>
    <atom:link href="${escapeXml(selfHref)}" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>`;

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "content-type": "application/rss+xml; charset=utf-8",
      "cache-control": "public, max-age=60, s-maxage=60",
    },
  });
}
