import type { Locale } from "@/i18n/config";
import { hasMeaningfulHtmlOrText, isArticleAvailableInLocale } from "@/i18n/localized";
import { cacheLife, cacheTag } from "next/cache";
import { buildSafeArticleHtmlAndToc, type TocHeading } from "@/features/articles/articleHtml.utils";
import { resolveHeroSlidesAndPool } from "@/features/hero/heroSlider.utils";
import { CATEGORIES } from "@/lib/categories.config";
import { resolveTagDisplayName } from "@/lib/hindiGlossary";
import { HERO_SIDE_CARD_COUNT, SECTION_CAROUSEL_LIMIT } from "@/lib/constants";
import { connectToDatabase, isDatabaseConfigured } from "@/server/db/connect";
import { ArticleModel, CategoryModel } from "@/server/models";
import {
  DEFAULT_SITE_SETTINGS,
  getSiteSettings,
  type SiteSettingsDto,
} from "@/server/repositories/adminOperations.service";
import { getHomepageConfig, type HomepageConfig } from "@/server/repositories/homepage.service";
import {
  doesPublicTagExist,
  findCanonicalSlugForLegacyCategory,
  getAdjacentCategoryArticlesQuery,
  getApprovedTeamMembers,
  getAuthorBySlugWithArticles,
  getCachedPublicCategoryMeta,
  getPublishedSitemapEntries,
  getTrendingArticles,
  mapMongoDocToArticle,
  rankRelatedArticles,
  type ApprovedTeamMemberDto,
  type SitemapArticleEntry,
} from "@/server/repositories/mongoArticles.repository";
import { articlesRepository } from "@/services/articles.repository";
import type { Article, CategoryConfig, CategorySlug, Show, Video } from "@/types";

export function toArticleCardSummary(article: Article): Article {
  const enBodyRaw = article.bodyHtml || (article.body ?? []).join(" ");
  const hasEnBody = hasMeaningfulHtmlOrText(enBodyRaw);
  const hiT = article.translations?.hi;
  const hiBodyRaw = hiT?.body || article.bodyHi || "";
  const hasHiBody = hasMeaningfulHtmlOrText(hiBodyRaw);
  const enT = article.translations?.en;

  return {
    id: article.id,
    slug: article.slug,
    title: article.title,
    ...(article.titleHi ? { titleHi: article.titleHi } : {}),
    ...(article.titleHighlight ? { titleHighlight: article.titleHighlight } : {}),
    ...(article.titleHighlightHi ? { titleHighlightHi: article.titleHighlightHi } : {}),
    excerpt: article.excerpt,
    ...(article.excerptHi ? { excerptHi: article.excerptHi } : {}),
    body: hasEnBody ? ["1"] : [],
    bodyHtml: "",
    bodyHi: "",
    category: article.category,
    ...(article.tag ? { tag: article.tag } : {}),
    ...(article.tagHi ? { tagHi: article.tagHi } : {}),
    ...(article.tags?.length ? { tags: article.tags } : {}),
    ...(article.tagsHi ? { tagsHi: article.tagsHi } : {}),
    author: {
      id: article.author.id,
      name: article.author.name,
      ...(article.author.nameHi ? { nameHi: article.author.nameHi } : {}),
      slug: article.author.slug,
      avatar: article.author.avatar,
      bio: "",
      title: article.author.title,
      ...(article.author.titleHi ? { titleHi: article.author.titleHi } : {}),
    },
    ...(article.authorHi ? { authorHi: article.authorHi } : {}),
    readTimeMinutes: article.readTimeMinutes,
    publishedAt: article.publishedAt,
    ...(article.updatedAt ? { updatedAt: article.updatedAt } : {}),
    status: article.status,
    isFeatured: article.isFeatured,
    featuredOrder: article.featuredOrder,
    ...(article.latestOrder !== undefined ? { latestOrder: article.latestOrder } : {}),
    ...(article.views !== undefined ? { views: article.views } : {}),
    heroImage: {
      src: article.heroImage.src,
      alt: article.heroImage.alt,
      ...(article.heroImage.blurDataURL ? { blurDataURL: article.heroImage.blurDataURL } : {}),
      ...(article.heroImage.width ? { width: article.heroImage.width } : {}),
      ...(article.heroImage.height ? { height: article.heroImage.height } : {}),
      focalPoint: article.heroImage.focalPoint,
    },
    ...(article.heroImageStyle ? { heroImageStyle: article.heroImageStyle } : {}),
    thumbnail: article.thumbnail,
    translations:
      enT || hiT
        ? {
            en: enT
              ? {
                  title: enT.title,
                  standfirst: enT.standfirst,
                  ...(enT.heroHighlight ? { heroHighlight: enT.heroHighlight } : {}),
                  ...(enT.coverAlt ? { coverAlt: enT.coverAlt } : {}),
                  body: hasEnBody ? "1" : "",
                  ...(enT.status ? { status: enT.status } : {}),
                  ...(enT.readTimeMinutes ? { readTimeMinutes: enT.readTimeMinutes } : {}),
                  ...(enT.source ? { source: enT.source } : {}),
                  ...(enT.reviewed !== undefined ? { reviewed: enT.reviewed } : {}),
                }
              : undefined,
            hi: hiT
              ? {
                  title: hiT.title,
                  standfirst: hiT.standfirst,
                  ...(hiT.heroHighlight ? { heroHighlight: hiT.heroHighlight } : {}),
                  ...(hiT.coverAlt ? { coverAlt: hiT.coverAlt } : {}),
                  body: hasHiBody ? "1" : "",
                  ...(hiT.status ? { status: hiT.status } : {}),
                  ...(hiT.readTimeMinutes ? { readTimeMinutes: hiT.readTimeMinutes } : {}),
                  ...(hiT.source ? { source: hiT.source } : {}),
                  ...(hiT.reviewed !== undefined ? { reviewed: hiT.reviewed } : {}),
                }
              : undefined,
          }
        : undefined,
  };
}

function tagCache(life: "minutes" | "hours", ...tags: string[]) {
  if (process.env.NODE_ENV === "test") return;
  try {
    cacheLife(
      life === "hours"
        ? { stale: 60, revalidate: 300, expire: 3600 }
        : { stale: 30, revalidate: 60, expire: 900 }
    );
    cacheTag(...tags);
  } catch {
    // Safe no-op outside Next runtime cache context
  }
}

export async function getCachedSiteSettings(): Promise<SiteSettingsDto> {
  "use cache";
  tagCache("minutes", "settings");
  if (!isDatabaseConfigured()) {
    return DEFAULT_SITE_SETTINGS;
  }
  try {
    return await getSiteSettings();
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}

export async function getCachedHomepageConfig(): Promise<HomepageConfig> {
  "use cache";
  tagCache("minutes", "homepage", "articles");
  return getHomepageConfig();
}

export async function getCachedHeroData(locale?: Locale): Promise<{
  slides: Article[];
  extraPool: Article[];
  autoplay: boolean;
  intervalMs: number;
  dbUnavailable: boolean;
}> {
  "use cache";
  tagCache("minutes", "articles", "homepage");
  let dbUnavailable = false;
  if (!isDatabaseConfigured()) {
    dbUnavailable = true;
    return { slides: [], extraPool: [], autoplay: true, intervalMs: 6000, dbUnavailable };
  }
  try {
    await connectToDatabase();
  } catch (err) {
    console.error("[Khabar By GenZ] Hero database connection failed:", err);
    dbUnavailable = true;
    return { slides: [], extraPool: [], autoplay: true, intervalMs: 6000, dbUnavailable };
  }

  const [config, latestPublished] = await Promise.all([
    getHomepageConfig(),
    articlesRepository.getLatest(24, locale),
  ]);
  const { slides, extraPool } = resolveHeroSlidesAndPool({
    mode: config.heroMode,
    slideCount: config.heroSlideCount,
    pinnedIds: config.pinnedArticleIds,
    latestPublished,
  });
  return {
    slides: slides.map(toArticleCardSummary),
    extraPool: extraPool.map(toArticleCardSummary),
    autoplay: config.heroAutoplay,
    intervalMs: config.heroIntervalMs,
    dbUnavailable,
  };
}

export async function getCachedHeroArticles(locale?: Locale): Promise<Article[]> {
  "use cache";
  tagCache("minutes", "articles");
  const rows = await articlesRepository.getHeroArticles(locale);
  return rows.map(toArticleCardSummary);
}

export async function getCachedHeroSideArticles(locale?: Locale): Promise<Article[]> {
  "use cache";
  tagCache("minutes", "articles");
  const rows = await articlesRepository.getHeroSideArticles(locale);
  return rows.map(toArticleCardSummary);
}

export async function getCachedLatestArticles(
  limit: number = SECTION_CAROUSEL_LIMIT,
  locale?: Locale
): Promise<Article[]> {
  "use cache";
  tagCache("minutes", "articles");
  const rows = await articlesRepository.getLatest(limit, locale);
  return rows.map(toArticleCardSummary);
}

export async function getCachedCategoryArticles(
  slug: CategorySlug,
  limit = 12,
  offset = 0,
  locale?: Locale,
  sort: "latest" | "popular" = "latest"
): Promise<Article[]> {
  "use cache";
  tagCache("minutes", "articles", `category:${slug}`);
  const rows = await articlesRepository.getByCategory(slug, { limit, offset, locale, sort });
  return rows.map(toArticleCardSummary);
}

export async function getCachedCategoryTotal(slug: CategorySlug, locale?: Locale): Promise<number> {
  "use cache";
  tagCache("minutes", "articles", `category:${slug}`);
  const all = await articlesRepository.getByCategory(slug, { limit: 200, offset: 0, locale });
  return all.length;
}

export async function getCachedArticleBySlug(slug: string): Promise<Article | null> {
  "use cache";
  tagCache("minutes", "articles", `article:${slug}`);
  return articlesRepository.getBySlug(slug);
}

export async function getCachedSafeArticleHtmlAndToc(
  slug: string,
  rawHtml: string | undefined,
  fallbackParagraphs: readonly string[]
): Promise<{ html: string; toc: TocHeading[] }> {
  "use cache";
  tagCache("minutes", "articles", `article:${slug}`);
  return buildSafeArticleHtmlAndToc(rawHtml, fallbackParagraphs);
}

export async function getUncachedArticleForPreview(slug: string): Promise<Article | null> {
  if (isDatabaseConfigured()) {
    try {
      await connectToDatabase();
      const doc = await ArticleModel.findOne({ slug })
        .populate("author", "name nameHi slug avatar bio bioHi authorTitle authorTitleHi")
        .lean();
      if (doc) {
        return mapMongoDocToArticle(doc as unknown as Record<string, unknown>);
      }
    } catch {
      // Fallback below
    }
  }
  return articlesRepository.getBySlug(slug);
}

export async function getCachedRelatedArticles(
  article: Article,
  limit = 6,
  locale?: Locale
): Promise<Article[]> {
  "use cache";
  tagCache("minutes", "articles", `article:${article.slug}`, `category:${article.category}`);
  const pool = await articlesRepository.getLatest(24, locale);
  const ranked = rankRelatedArticles(article, pool, limit);
  const resolved =
    ranked.length > 0 ? ranked : await articlesRepository.getRelated(article, limit, locale);
  return resolved.map(toArticleCardSummary);
}

export async function getCachedTrendingArticles(limit = 5, locale?: Locale): Promise<Article[]> {
  "use cache";
  tagCache("minutes", "articles", "homepage");
  const config = await getHomepageConfig();
  if (config.trendingMode === "manual" && config.manualTrendingIds.length > 0) {
    const pool = await articlesRepository.getLatest(200, locale);
    const byId = new Map(pool.map((a) => [a.id, a]));
    const pinned = config.manualTrendingIds
      .map((id) => byId.get(id))
      .filter((a): a is Article =>
        Boolean(a && (!locale || isArticleAvailableInLocale(a, locale)))
      );
    if (pinned.length > 0) {
      if (pinned.length >= limit) {
        return pinned.slice(0, limit).map(toArticleCardSummary);
      }
      const seen = new Set(pinned.map((a) => a.id));
      const fill = await getTrendingArticles(articlesRepository, limit + pinned.length, locale);
      return [...pinned, ...fill.filter((a) => !seen.has(a.id))]
        .slice(0, limit)
        .map(toArticleCardSummary);
    }
  }
  const rows = await getTrendingArticles(articlesRepository, limit, locale);
  return rows.map(toArticleCardSummary);
}

export async function getCachedShows(): Promise<Show[]> {
  "use cache";
  tagCache("hours", "articles", "shows");
  return articlesRepository.getShows();
}

export async function getCachedOriginals(limit?: number): Promise<Video[]> {
  "use cache";
  tagCache("hours", "articles", "originals");
  return articlesRepository.getOriginals(limit);
}

export async function getCachedActiveCategories(): Promise<CategoryConfig[]> {
  "use cache";
  tagCache("hours", "categories");

  if (isDatabaseConfigured()) {
    try {
      await connectToDatabase();
      const docs = await CategoryModel.find({ status: "active" })
        .sort({ order: 1, label: 1 })
        .lean();
      if (docs.length > 0) {
        return docs.map((d) => {
          const raw = d as {
            descriptionHi?: string;
            showOnHomepage?: boolean;
            legacySlugs?: string[];
          };
          return {
            id: d.slug as CategorySlug,
            slug: d.slug as CategorySlug,
            label: d.label,
            labelHi: d.labelHi || undefined,
            description: d.description,
            descriptionHi: raw.descriptionHi || undefined,
            subTopics: d.subTags,
            color: d.color,
            showInNav: d.showInNav !== false,
            showOnHomepage: raw.showOnHomepage !== false,
            order: d.order,
            legacySlugs: Array.isArray(raw.legacySlugs) ? raw.legacySlugs : [],
          };
        });
      }
    } catch {
      // Fallback cleanly to config categories
    }
  }
  return CATEGORIES.map((c) => ({ ...c, showInNav: true, showOnHomepage: true }));
}

export async function getCachedNavCategories(): Promise<CategoryConfig[]> {
  "use cache";
  tagCache("hours", "categories");
  const all = await getCachedActiveCategories();
  return all.filter((c) => c.showInNav !== false);
}

export async function getCachedCategoryMeta(
  slug: string,
  fallback: CategoryConfig | undefined
): Promise<CategoryConfig | undefined> {
  "use cache";
  tagCache("minutes", "categories", `category:${slug}`);
  return getCachedPublicCategoryMeta(slug, fallback);
}

export async function getCachedLegacyCategoryTarget(slug: string): Promise<string | null> {
  "use cache";
  tagCache("hours", "categories");
  return findCanonicalSlugForLegacyCategory(slug);
}

export async function getCachedArticlesByTagSlug(
  tagSlug: string,
  page = 1,
  limit = 12,
  locale?: Locale,
  sort: "latest" | "popular" = "latest"
): Promise<{ items: Article[]; total: number; displayLabel: string; exists: boolean }> {
  "use cache";
  tagCache("minutes", "articles", "tags", `tag:${tagSlug.toLowerCase()}`);

  const normalized = tagSlug.trim().toLowerCase();
  const normalizedWords = normalized.replace(/-/g, " ");

  const [all, tagInDb] = await Promise.all([
    articlesRepository.getLatest(200, locale),
    doesPublicTagExist(normalized),
  ]);

  const matched = all.filter((article) => {
    const primary = (article.tag || "").trim().toLowerCase();
    const extraTags = (article.tags ?? []).map((t) => t.trim().toLowerCase());
    return (
      primary === normalized ||
      primary === normalizedWords ||
      primary.replace(/\s+/g, "-") === normalized ||
      extraTags.some(
        (t) => t === normalized || t === normalizedWords || t.replace(/\s+/g, "-") === normalized
      )
    );
  });

  if (sort === "popular") {
    matched.sort(
      (a, b) =>
        (b.views ?? 0) - (a.views ?? 0) ||
        new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );
  }

  const knownSubTopic = CATEGORIES.some((c) =>
    (c.subTopics ?? []).some(
      (t) =>
        t.trim().toLowerCase() === normalized ||
        t.trim().toLowerCase() === normalizedWords ||
        t.trim().toLowerCase().replace(/\s+/g, "-") === normalized
    )
  );

  const rawLabel =
    matched[0]?.tags?.find((t) => t.toLowerCase().replace(/\s+/g, "-") === normalized) ||
    matched[0]?.tag ||
    tagSlug
      .split("-")
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
      .join(" ");

  const displayLabel =
    locale === "hi" ? resolveTagDisplayName(rawLabel, "hi", matched[0]?.tagsHi) : rawLabel;

  const offset = (Math.max(1, page) - 1) * limit;
  return {
    items: matched.slice(offset, offset + limit).map(toArticleCardSummary),
    total: matched.length,
    displayLabel,
    exists: matched.length > 0 || tagInDb || knownSubTopic,
  };
}

export async function getCachedAuthorProfile(
  slug: string,
  page = 1,
  limit = 12,
  locale?: Locale,
  sort: "latest" | "popular" = "latest"
) {
  "use cache";
  tagCache("minutes", "articles", `author:${slug}`);
  return getAuthorBySlugWithArticles(slug, articlesRepository, page, limit, locale, sort);
}

export async function getCachedApprovedTeamMembers(): Promise<ApprovedTeamMemberDto[]> {
  "use cache";
  tagCache("minutes", "articles", "team");
  return getApprovedTeamMembers();
}

export async function getCachedAdjacentCategoryArticles(
  current: Article,
  locale?: Locale
): Promise<{ prev: Article | null; next: Article | null }> {
  "use cache";
  tagCache("minutes", "articles", `category:${current.category}`);
  const adjacent = await getAdjacentCategoryArticlesQuery(
    current.category,
    current.publishedAt,
    current.slug,
    locale
  );
  return {
    prev: adjacent.prev ? toArticleCardSummary(adjacent.prev) : null,
    next: adjacent.next ? toArticleCardSummary(adjacent.next) : null,
  };
}

export async function getCachedSitemapArticles(
  indexAutoTranslated: boolean
): Promise<SitemapArticleEntry[]> {
  "use cache";
  tagCache("minutes", "sitemaps", "articles");
  return getPublishedSitemapEntries(indexAutoTranslated);
}

export const HERO_SIDE_FALLBACK_LIMIT = HERO_SIDE_CARD_COUNT + 1;
