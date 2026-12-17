import { Types } from "mongoose";
import type { Locale } from "@/i18n/config";
import { isArticleAvailableInLocale } from "@/i18n/localized";
import { normalizeBodyToParagraphs } from "@/lib/editorial";
import { filterArticlesByQuery, type SearchFilterOptions } from "@/features/search/search.utils";
import { HERO_FEATURED_SLOTS, HERO_SIDE_CARD_COUNT, SECTION_CAROUSEL_LIMIT } from "@/lib/constants";
import {
  APPROVED_TEAM_ORDER_MAP,
  APPROVED_TEAM_ROSTER,
  APPROVED_TEAM_SLUGS,
} from "@/lib/team.config";
import { connectToDatabase, isDatabaseConfigured, withDatabaseRetry } from "@/server/db/connect";
import {
  ArticleModel,
  AuditLogModel,
  CategoryModel,
  MediaModel,
  ShowModel,
  TagModel,
  UserModel,
  VideoModel,
} from "@/server/models";
import type { ArticleRepository, CategoryQueryOptions } from "@/services/articles.repository";
import type { Article, CategoryConfig, CategorySlug, Show, Video } from "@/types";
import { invalidateContentTags } from "@/server/services/revalidate";
import {
  planArticleTranslation,
  runArticleTranslationById,
  scheduleBackgroundTranslation,
} from "@/server/services/translation";

let loggedDbWarning = false;

function warnDbUnavailableOnce(reason: string) {
  if (!loggedDbWarning && process.env.NODE_ENV !== "test") {
    loggedDbWarning = true;
    console.warn(
      `[Khabar By GenZ] MongoDB unavailable (serving empty state, no fake articles): ${reason}`
    );
  }
}

const AUTHOR_PUBLIC_SELECT = "name nameHi slug avatar bio bioHi authorTitle authorTitleHi";
const AUTHOR_CARD_SELECT = "name nameHi slug avatar authorTitle authorTitleHi";

/**
 * Lightweight MongoDB projection for card/list queries: excludes multi-kilobyte HTML
 * bodies (`body`, `bodyHi`, `translations.*.body`) while computing a compact non-empty
 * marker (`"<p>1</p>"` or `""`) so locale-availability filters stay 100% accurate.
 */
const ARTICLE_CARD_PROJECTION: Record<string, unknown> = {
  title: 1,
  titleHi: 1,
  titleHighlight: 1,
  titleHighlightHi: 1,
  slug: 1,
  excerpt: 1,
  excerptHi: 1,
  language: 1,
  displayMode: 1,
  category: 1,
  tag: 1,
  tagHi: 1,
  tags: 1,
  author: 1,
  heroImage: 1,
  heroImageStyle: 1,
  thumbnail: 1,
  status: 1,
  publishedAt: 1,
  updatedAt: 1,
  isFeatured: 1,
  featuredOrder: 1,
  latestOrder: 1,
  readTimeMinutes: 1,
  views: 1,
  likes: 1,
  shares: 1,
  "translations.en.title": 1,
  "translations.en.standfirst": 1,
  "translations.en.status": 1,
  "translations.en.source": 1,
  "translations.en.reviewed": 1,
  "translations.en.readTimeMinutes": 1,
  "translations.en.heroHighlight": 1,
  "translations.hi.title": 1,
  "translations.hi.standfirst": 1,
  "translations.hi.status": 1,
  "translations.hi.source": 1,
  "translations.hi.reviewed": 1,
  "translations.hi.readTimeMinutes": 1,
  "translations.hi.heroHighlight": 1,
  body: { $cond: [{ $gt: [{ $strLenCP: { $ifNull: ["$body", ""] } }, 0] }, "<p>1</p>", ""] },
  bodyHi: { $cond: [{ $gt: [{ $strLenCP: { $ifNull: ["$bodyHi", ""] } }, 0] }, "<p>1</p>", ""] },
  "translations.en.body": {
    $cond: [
      { $gt: [{ $strLenCP: { $ifNull: ["$translations.en.body", ""] } }, 0] },
      "<p>1</p>",
      "",
    ],
  },
  "translations.hi.body": {
    $cond: [
      { $gt: [{ $strLenCP: { $ifNull: ["$translations.hi.body", ""] } }, 0] },
      "<p>1</p>",
      "",
    ],
  },
};

let tagHiCache: { map: Map<string, string>; expiresAt: number } | null = null;

export function invalidateTagHiCache(): void {
  tagHiCache = null;
}

async function getCachedTagHiMap(): Promise<Map<string, string>> {
  const now = Date.now();
  if (process.env.NODE_ENV !== "test" && tagHiCache && tagHiCache.expiresAt > now) {
    return tagHiCache.map;
  }
  const tagDocs = await TagModel.find({
    nameHi: { $exists: true, $ne: "" },
  })
    .select("name nameHi")
    .lean();
  const byLowerName = new Map<string, string>();
  for (const t of tagDocs) {
    const hi = (t as { nameHi?: string }).nameHi?.trim() || "";
    if (hi) byLowerName.set(t.name.toLowerCase(), hi);
  }
  if (process.env.NODE_ENV !== "test") {
    tagHiCache = { map: byLowerName, expiresAt: now + 60_000 };
  }
  return byLowerName;
}

async function enrichArticlesWithTagHi(articles: Article[]): Promise<Article[]> {
  if (articles.length === 0) return articles;
  const byLowerName = await getCachedTagHiMap();
  if (byLowerName.size === 0) return articles;

  return articles.map((a) => {
    const tagsHi: Record<string, string> = {};
    for (const raw of [a.tag, ...(a.tags ?? [])]) {
      const clean = (raw || "").trim();
      if (!clean) continue;
      const hi = byLowerName.get(clean.toLowerCase());
      if (hi) tagsHi[clean.toLowerCase()] = hi;
    }
    const primaryHi = a.tag?.trim()
      ? a.tagHi?.trim() || byLowerName.get(a.tag.trim().toLowerCase())
      : a.tagHi;
    return {
      ...a,
      ...(primaryHi ? { tagHi: primaryHi } : {}),
      ...(Object.keys(tagsHi).length > 0 ? { tagsHi } : {}),
    };
  });
}

function buildLocaleMongoFilter(locale?: Locale): Record<string, unknown> {
  if (locale === "en") {
    return {
      title: { $exists: true, $nin: ["", null] },
      body: { $exists: true, $nin: ["", null] },
    };
  }
  if (locale === "hi") {
    return {
      $and: [
        {
          $or: [
            { "translations.hi.title": { $exists: true, $nin: ["", null] } },
            { titleHi: { $exists: true, $nin: ["", null] } },
          ],
        },
        {
          $or: [
            { "translations.hi.body": { $exists: true, $nin: ["", null] } },
            { bodyHi: { $exists: true, $nin: ["", null] } },
          ],
        },
      ],
    };
  }
  return {};
}

interface PopulatedAuthor {
  _id?: { toString(): string };
  name?: string;
  nameHi?: string;
  slug?: string;
  avatar?: string;
  bio?: string;
  bioHi?: string;
  authorTitle?: string;
  authorTitleHi?: string;
}

function mapLangBundle(
  raw: Record<string, unknown>,
  fallback: {
    title?: string;
    standfirst?: string;
    body?: string;
    heroHighlight?: string;
    pullQuote?: string;
    coverCaption?: string;
    coverAlt?: string;
    seoTitle?: string;
    seoDescription?: string;
    keyPoints?: string[];
  }
) {
  const title = raw.title ? String(raw.title) : (fallback.title ?? "");
  const standfirst = raw.standfirst ? String(raw.standfirst) : (fallback.standfirst ?? "");
  const body = raw.body ? String(raw.body) : (fallback.body ?? "");
  const heroHighlight = raw.heroHighlight
    ? String(raw.heroHighlight)
    : (fallback.heroHighlight ?? "");
  const pullQuote = raw.pullQuote ? String(raw.pullQuote) : (fallback.pullQuote ?? "");
  const coverCaption = raw.coverCaption ? String(raw.coverCaption) : (fallback.coverCaption ?? "");
  const coverAlt = raw.coverAlt ? String(raw.coverAlt) : (fallback.coverAlt ?? "");
  const seoTitle = raw.seoTitle ? String(raw.seoTitle) : (fallback.seoTitle ?? "");
  const seoDescription = raw.seoDescription
    ? String(raw.seoDescription)
    : (fallback.seoDescription ?? "");
  const keyPoints = Array.isArray(raw.keyPoints)
    ? raw.keyPoints.map(String)
    : (fallback.keyPoints ?? []);

  return {
    title,
    standfirst,
    body,
    keyPoints,
    pullQuote,
    coverAlt,
    coverCaption,
    seoTitle,
    seoDescription,
    heroHighlight,
    status: (raw.status === "ready" || raw.status === "draft"
      ? raw.status
      : title && body
        ? "ready"
        : title || standfirst || body
          ? "draft"
          : "empty") as "empty" | "draft" | "ready",
    readTimeMinutes: typeof raw.readTimeMinutes === "number" ? raw.readTimeMinutes : undefined,
    source: (raw.source === "auto" || raw.source === "manual" ? raw.source : undefined) as
      "manual" | "auto" | undefined,
    sourceLang: (raw.sourceLang === "en" || raw.sourceLang === "hi"
      ? raw.sourceLang
      : undefined) as "en" | "hi" | undefined,
    sourceHash: raw.sourceHash ? String(raw.sourceHash) : undefined,
    translatedAt: raw.translatedAt
      ? new Date(raw.translatedAt as string | Date).toISOString()
      : undefined,
    edited: Boolean(raw.edited),
    reviewed: Boolean(raw.reviewed),
    reviewedAt: raw.reviewedAt
      ? new Date(raw.reviewedAt as string | Date).toISOString()
      : undefined,
    jobStatus:
      raw.jobStatus === "pending" ||
      raw.jobStatus === "pending-retry" ||
      raw.jobStatus === "done" ||
      raw.jobStatus === "failed"
        ? (raw.jobStatus as "pending" | "pending-retry" | "done" | "failed")
        : ("idle" as const),
    jobError: raw.jobError ? String(raw.jobError) : undefined,
    jobAttempts: typeof raw.jobAttempts === "number" ? raw.jobAttempts : undefined,
    lastAttemptAt: raw.lastAttemptAt
      ? new Date(raw.lastAttemptAt as string | Date).toISOString()
      : undefined,
  };
}

export function mapMongoDocToArticle(doc: Record<string, unknown>): Article {
  const authorRaw = doc.author as PopulatedAuthor | undefined;
  const coAuthorsRaw = Array.isArray(doc.coAuthors) ? (doc.coAuthors as PopulatedAuthor[]) : [];
  const bodyHtml = typeof doc.body === "string" ? doc.body : "";
  const bodyParagraphs = normalizeBodyToParagraphs(bodyHtml);

  const hero = (doc.heroImage as Record<string, unknown> | undefined) ?? {};
  const thumb = (doc.thumbnail as Record<string, unknown> | undefined) ?? {};
  const focal = (hero.focalPoint as Record<string, unknown> | undefined) ?? {};
  const seo = (doc.seo as Record<string, unknown> | undefined) ?? {};
  const rawTranslations = (doc.translations as Record<string, unknown> | undefined) ?? {};
  const rawHi = (rawTranslations.hi as Record<string, unknown> | undefined) ?? {};
  const rawEn = (rawTranslations.en as Record<string, unknown> | undefined) ?? {};
  const rawJob = (doc.translationJob as Record<string, unknown> | undefined) ?? {};

  const hiBundle = mapLangBundle(rawHi, {
    title: doc.titleHi ? String(doc.titleHi) : "",
    standfirst: doc.excerptHi ? String(doc.excerptHi) : "",
    body: doc.bodyHi ? String(doc.bodyHi) : "",
    heroHighlight: doc.titleHighlightHi ? String(doc.titleHighlightHi) : "",
    pullQuote: doc.pullQuoteHi ? String(doc.pullQuoteHi) : "",
  });
  const enBundle = mapLangBundle(rawEn, {
    title: bodyHtml || String(doc.title ?? "") !== hiBundle.title ? String(doc.title ?? "") : "",
    standfirst:
      bodyHtml || String(doc.excerpt ?? "") !== hiBundle.standfirst
        ? String(doc.excerpt ?? "")
        : "",
    body: bodyHtml,
    heroHighlight: doc.titleHighlight ? String(doc.titleHighlight) : "",
    pullQuote: doc.pullQuote ? String(doc.pullQuote) : "",
    coverCaption: hero.caption ? String(hero.caption) : "",
    coverAlt: hero.alt ? String(hero.alt) : "",
    seoTitle: seo.title ? String(seo.title) : "",
    seoDescription: seo.description ? String(seo.description) : "",
    keyPoints: Array.isArray(doc.keyPoints) ? doc.keyPoints.map(String) : [],
  });

  const hiTitle = hiBundle.title || undefined;
  const hiStandfirst = hiBundle.standfirst || undefined;
  const hiBody = hiBundle.body || undefined;
  const hiHighlight = hiBundle.heroHighlight || undefined;
  const hiPullQuote = hiBundle.pullQuote || undefined;

  return {
    id: String(doc._id ?? ""),
    slug: String(doc.slug ?? ""),
    title: String(doc.title ?? ""),
    titleHi: hiTitle,
    titleHighlight: doc.titleHighlight ? String(doc.titleHighlight) : undefined,
    titleHighlightHi: hiHighlight,
    excerpt: String(doc.excerpt ?? ""),
    excerptHi: hiStandfirst,
    body: bodyParagraphs,
    bodyHtml,
    bodyHi: hiBody,
    language: doc.language === "hi" ? "hi" : "en",
    displayMode: doc.displayMode === "stacked" ? "stacked" : "toggle",
    autoTranslate: typeof doc.autoTranslate === "boolean" ? doc.autoTranslate : undefined,
    translationJob: rawJob.status
      ? {
          status: (["pending", "pending-retry", "done", "failed"].includes(String(rawJob.status))
            ? String(rawJob.status)
            : "idle") as "idle" | "pending" | "pending-retry" | "done" | "failed",
          sourceLang:
            rawJob.sourceLang === "en" || rawJob.sourceLang === "hi"
              ? rawJob.sourceLang
              : undefined,
          targetLang:
            rawJob.targetLang === "en" || rawJob.targetLang === "hi"
              ? rawJob.targetLang
              : undefined,
          sourceHash: rawJob.sourceHash ? String(rawJob.sourceHash) : undefined,
          attempts: typeof rawJob.attempts === "number" ? rawJob.attempts : undefined,
          lastError: rawJob.lastError ? String(rawJob.lastError) : undefined,
          queuedAt: rawJob.queuedAt
            ? new Date(rawJob.queuedAt as string | Date).toISOString()
            : undefined,
          completedAt: rawJob.completedAt
            ? new Date(rawJob.completedAt as string | Date).toISOString()
            : undefined,
        }
      : undefined,
    translations: {
      en: enBundle,
      hi: hiBundle,
    },
    keyPoints: Array.isArray(doc.keyPoints) ? doc.keyPoints.map(String) : undefined,
    pullQuote: doc.pullQuote ? String(doc.pullQuote) : undefined,
    pullQuoteHi: hiPullQuote,
    category: String(doc.category ?? "politiq") as CategorySlug,
    tag: doc.tag ? String(doc.tag) : undefined,
    tagHi: doc.tagHi ? String(doc.tagHi) : undefined,
    tags: Array.isArray(doc.tags) ? doc.tags.map(String) : [],
    author: {
      id: authorRaw?._id ? authorRaw._id.toString() : undefined,
      name: authorRaw?.name || "Khabar Desk",
      nameHi: authorRaw?.nameHi || undefined,
      slug: authorRaw?.slug || undefined,
      avatar: authorRaw?.avatar || "/brand/logo-app-icon.png",
      bio: authorRaw?.bio || undefined,
      bioHi: authorRaw?.bioHi || undefined,
      title: authorRaw?.authorTitle?.trim() || "Correspondent",
      titleHi: authorRaw?.authorTitleHi?.trim() || undefined,
    },
    coAuthors: (() => {
      const seenIds = new Set<string>(authorRaw?._id ? [authorRaw._id.toString()] : []);
      const seenNames = new Set<string>(
        authorRaw?.name ? [authorRaw.name.trim().toLowerCase()] : []
      );
      const unique: NonNullable<Article["coAuthors"]> = [];
      for (const c of coAuthorsRaw) {
        if (!c || typeof c !== "object" || !c.name) continue;
        const cid = c._id ? c._id.toString() : "";
        const cname = c.name.trim().toLowerCase();
        if ((cid && seenIds.has(cid)) || seenNames.has(cname)) continue;
        if (cid) seenIds.add(cid);
        seenNames.add(cname);
        unique.push({
          id: cid || undefined,
          name: c.name || "Contributor",
          nameHi: c.nameHi || undefined,
          slug: c.slug || undefined,
          avatar: c.avatar || "/brand/logo-app-icon.png",
          bio: c.bio || undefined,
          bioHi: c.bioHi || undefined,
          title: c.authorTitle?.trim() || "Correspondent",
          titleHi: c.authorTitleHi?.trim() || undefined,
        });
      }
      return unique;
    })(),
    authorHi: doc.authorHi ? String(doc.authorHi) : undefined,
    readTimeMinutes: Number(doc.readTimeMinutes ?? 4),
    publishedAt: doc.publishedAt
      ? new Date(doc.publishedAt as string | Date).toISOString()
      : doc.createdAt
        ? new Date(doc.createdAt as string | Date).toISOString()
        : "1970-01-01T00:00:00.000Z",
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt as string | Date).toISOString() : undefined,
    heroImage: {
      src: String(hero.src ?? ""),
      alt: String(hero.alt ?? doc.title ?? ""),
      caption: hero.caption ? String(hero.caption) : undefined,
      credit: hero.credit ? String(hero.credit) : undefined,
      focalPoint: {
        x: Number(focal.x ?? 64),
        y: Number(focal.y ?? 42),
      },
      blurDataURL: hero.blurDataURL ? String(hero.blurDataURL) : undefined,
    },
    heroImageStyle: doc.heroImageStyle === "graphic" ? "graphic" : "photo",
    thumbnail: {
      src: String(thumb.src ?? hero.src ?? ""),
      alt: String(thumb.alt ?? doc.title ?? ""),
      blurDataURL: thumb.blurDataURL ? String(thumb.blurDataURL) : undefined,
    },
    isFeatured: Boolean(doc.isFeatured),
    featuredOrder: Number(doc.featuredOrder ?? 0),
    showInHero: doc.showInHero === undefined ? true : Boolean(doc.showInHero),
    allowComments: doc.allowComments === undefined ? true : Boolean(doc.allowComments),
    reviewRequested: Boolean(doc.reviewRequested),
    relatedArticleIds: Array.isArray(doc.relatedArticleIds)
      ? doc.relatedArticleIds.map((r) => String(r))
      : [],
    latestOrder: typeof doc.latestOrder === "number" ? doc.latestOrder : undefined,
    status: String(doc.status ?? "published") as Article["status"],
    scheduledAt: doc.scheduledAt
      ? new Date(doc.scheduledAt as string | Date).toISOString()
      : undefined,
    views: Number(doc.views ?? 0),
    likes: Number(doc.likes ?? 0),
    shares: Number(doc.shares ?? 0),
    seo: {
      title: seo.title ? String(seo.title) : undefined,
      description: seo.description ? String(seo.description) : undefined,
      ogImage: seo.ogImage ? String(seo.ogImage) : undefined,
      canonicalUrl: seo.canonicalUrl ? String(seo.canonicalUrl) : undefined,
    },
  };
}

/** Lazily publishes any scheduled articles whose `scheduledAt` timestamp has passed. */
export async function publishDueScheduledArticles(): Promise<number> {
  if (!isDatabaseConfigured()) return 0;
  try {
    await connectToDatabase();
    const now = new Date();
    const dueDocs = await ArticleModel.find({
      status: "scheduled",
      scheduledAt: { $lte: now },
    }).lean();

    if (dueDocs.length === 0) return 0;

    for (const doc of dueDocs) {
      const effectivePubAt = doc.scheduledAt ? new Date(doc.scheduledAt) : now;
      const plan = await planArticleTranslation({
        ...doc,
        status: "published",
      } as unknown as Record<string, unknown>);
      const setUpdate: Record<string, unknown> = {
        status: "published",
        publishedAt: effectivePubAt,
      };
      if (plan.needed && plan.targetLang && plan.sourceLang && plan.sourceHash) {
        setUpdate[`translations.${plan.targetLang}.jobStatus`] = "pending";
        setUpdate.translationJob = {
          status: "pending",
          sourceLang: plan.sourceLang,
          targetLang: plan.targetLang,
          sourceHash: plan.sourceHash,
          attempts: 0,
          lastError: "",
          queuedAt: now,
          completedAt: null,
        };
      }
      await ArticleModel.updateOne({ _id: doc._id, status: "scheduled" }, { $set: setUpdate });
      if (plan.needed) {
        const idStr = doc._id.toString();
        scheduleBackgroundTranslation(() =>
          runArticleTranslationById(idStr, { trigger: "publish" })
        );
      }
      await AuditLogModel.create({
        actorId: doc.author,
        actorEmail: "cron@khabarbygenz.in",
        action: "publish",
        targetType: "article",
        targetId: doc._id.toString(),
        summary: `Auto-published scheduled article "${doc.title}"`,
      }).catch(() => {});
      invalidateContentTags({
        slug: doc.slug,
        category: doc.category,
        tags: doc.tags,
      });
    }
    return dueDocs.length;
  } catch {
    return 0;
  }
}

export class MongoArticleRepository implements ArticleRepository {
  private async withDbOrEmpty<T>(dbFn: () => Promise<T>, emptyValue: T, label: string): Promise<T> {
    if (!isDatabaseConfigured()) {
      warnDbUnavailableOnce("MONGODB_URI is not configured.");
      return emptyValue;
    }
    try {
      return await withDatabaseRetry(dbFn);
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Database unavailable";
      console.error(`[Khabar By GenZ] MongoDB query "${label}" failed: ${msg}`);
      return emptyValue;
    }
  }

  async getHeroArticles(locale?: Locale): Promise<Article[]> {
    return this.withDbOrEmpty(
      async () => {
        const docs = await ArticleModel.find(
          {
            status: "published",
            publishedAt: { $lte: new Date() },
            isFeatured: true,
            ...buildLocaleMongoFilter(locale),
          },
          ARTICLE_CARD_PROJECTION
        )
          .sort({ featuredOrder: 1, publishedAt: -1 })
          .limit(HERO_FEATURED_SLOTS * 2)
          .populate("author", AUTHOR_CARD_SELECT)
          .lean();
        const mapped = docs.map((d) =>
          mapMongoDocToArticle(d as unknown as Record<string, unknown>)
        );
        const filtered = (
          locale ? mapped.filter((a) => isArticleAvailableInLocale(a, locale)) : mapped
        ).slice(0, HERO_FEATURED_SLOTS);
        return enrichArticlesWithTagHi(filtered);
      },
      [],
      "getHeroArticles"
    );
  }

  async getHeroSideArticles(locale?: Locale): Promise<Article[]> {
    return this.withDbOrEmpty(
      async () => {
        const hero = await this.getHeroArticles(locale);
        const heroSlugs = hero.map((a) => a.slug);
        const docs = await ArticleModel.find(
          {
            status: "published",
            publishedAt: { $lte: new Date() },
            slug: { $nin: heroSlugs },
            ...buildLocaleMongoFilter(locale),
          },
          ARTICLE_CARD_PROJECTION
        )
          .sort({ publishedAt: -1 })
          .limit(HERO_SIDE_CARD_COUNT * 2)
          .populate("author", AUTHOR_CARD_SELECT)
          .lean();
        const mapped = docs.map((d) =>
          mapMongoDocToArticle(d as unknown as Record<string, unknown>)
        );
        const filtered = (
          locale ? mapped.filter((a) => isArticleAvailableInLocale(a, locale)) : mapped
        ).slice(0, HERO_SIDE_CARD_COUNT);
        return enrichArticlesWithTagHi(filtered);
      },
      [],
      "getHeroSideArticles"
    );
  }

  async getLatest(limit: number = SECTION_CAROUSEL_LIMIT, locale?: Locale): Promise<Article[]> {
    const safeLimit = Math.max(0, limit);
    if (safeLimit === 0) return [];
    return this.withDbOrEmpty(
      async () => {
        const baseFilter = {
          status: "published" as const,
          publishedAt: { $lte: new Date() },
          ...buildLocaleMongoFilter(locale),
        };
        const fetchLimit = Math.max(safeLimit * 2, safeLimit + 8);
        const [pinnedDocs, recentDocs] = await Promise.all([
          ArticleModel.find({ ...baseFilter, latestOrder: { $ne: null } }, ARTICLE_CARD_PROJECTION)
            .sort({ latestOrder: 1, publishedAt: -1, _id: -1 })
            .limit(safeLimit)
            .populate("author", AUTHOR_CARD_SELECT)
            .lean(),
          ArticleModel.find(
            {
              ...baseFilter,
              $or: [{ latestOrder: null }, { latestOrder: { $exists: false } }],
            },
            ARTICLE_CARD_PROJECTION
          )
            .sort({ publishedAt: -1, _id: -1 })
            .limit(fetchLimit)
            .populate("author", AUTHOR_CARD_SELECT)
            .lean(),
        ]);

        const seenIds = new Set<string>();
        const mergedDocs = [...pinnedDocs, ...recentDocs].filter((d) => {
          const id = String((d as { _id?: unknown })._id ?? "");
          if (!id || seenIds.has(id)) return false;
          seenIds.add(id);
          return true;
        });

        const latest = mergedDocs
          .map((d) => mapMongoDocToArticle(d as unknown as Record<string, unknown>))
          .filter((a) => !locale || isArticleAvailableInLocale(a, locale))
          .sort((a, b) => {
            const ao = a.latestOrder ?? Number.MAX_SAFE_INTEGER;
            const bo = b.latestOrder ?? Number.MAX_SAFE_INTEGER;
            if (ao !== bo) return ao - bo;
            return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
          })
          .slice(0, safeLimit);
        return enrichArticlesWithTagHi(latest);
      },
      [],
      "getLatest"
    );
  }

  async getByCategory(
    slug: CategorySlug | string,
    options: CategoryQueryOptions = {}
  ): Promise<Article[]> {
    const offset = Math.max(0, options.offset ?? 0);
    const limit = options.limit !== undefined ? Math.max(0, options.limit) : undefined;
    if (limit === 0) return [];
    const locale = options.locale;
    const sortSpec: Record<string, 1 | -1> =
      options.sort === "popular" ? { views: -1, publishedAt: -1 } : { publishedAt: -1 };
    return this.withDbOrEmpty(
      async () => {
        const query = ArticleModel.find(
          {
            status: "published",
            publishedAt: { $lte: new Date() },
            category: slug,
            ...buildLocaleMongoFilter(locale),
          },
          ARTICLE_CARD_PROJECTION
        )
          .sort(sortSpec)
          .populate("author", AUTHOR_CARD_SELECT);
        if (limit !== undefined) {
          query.limit(offset + Math.max(limit * 2, 16));
        }
        const docs = await query.lean();
        const mapped = docs
          .map((d) => mapMongoDocToArticle(d as unknown as Record<string, unknown>))
          .filter((a) => !locale || isArticleAvailableInLocale(a, locale));
        const sliced =
          limit !== undefined ? mapped.slice(offset, offset + limit) : mapped.slice(offset);
        return enrichArticlesWithTagHi(sliced);
      },
      [],
      "getByCategory"
    );
  }

  async getByTag(
    tag: string,
    limit: number = SECTION_CAROUSEL_LIMIT,
    category?: CategorySlug,
    locale?: Locale
  ): Promise<Article[]> {
    const safeLimit = Math.max(0, limit);
    return this.withDbOrEmpty(
      async () => {
        const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const filter: Record<string, unknown> = {
          status: "published",
          publishedAt: { $lte: new Date() },
          $and: [
            {
              $or: [
                { tag: { $regex: new RegExp(`^${escaped}$`, "i") } },
                { tags: { $regex: new RegExp(`^${escaped}$`, "i") } },
              ],
            },
            buildLocaleMongoFilter(locale),
          ],
        };
        if (category) filter.category = category;
        const docs = await ArticleModel.find(filter, ARTICLE_CARD_PROJECTION)
          .sort({ publishedAt: -1 })
          .limit(safeLimit * 2)
          .populate("author", AUTHOR_CARD_SELECT)
          .lean();
        const mapped = docs
          .map((d) => mapMongoDocToArticle(d as unknown as Record<string, unknown>))
          .filter((a) => !locale || isArticleAvailableInLocale(a, locale));
        return enrichArticlesWithTagHi(mapped.slice(0, safeLimit));
      },
      [],
      "getByTag"
    );
  }

  async getBySlug(slug: string, allowDraftPreview = false): Promise<Article | null> {
    return this.withDbOrEmpty(
      async () => {
        const filter: Record<string, unknown> = { slug };
        if (!allowDraftPreview) {
          filter.status = "published";
          filter.publishedAt = { $lte: new Date() };
        }
        const doc = await ArticleModel.findOne(filter)
          .populate("author", AUTHOR_PUBLIC_SELECT)
          .populate("coAuthors", AUTHOR_PUBLIC_SELECT)
          .lean();
        if (!doc) return null;
        const article = mapMongoDocToArticle(doc as unknown as Record<string, unknown>);
        if (article.heroImage?.src && (!article.heroImage.width || !article.heroImage.height)) {
          const media = await MediaModel.findOne({ url: article.heroImage.src })
            .select("width height")
            .lean()
            .catch(() => null);
          if (
            media &&
            typeof media.width === "number" &&
            typeof media.height === "number" &&
            media.width > 0 &&
            media.height > 0
          ) {
            article.heroImage = {
              ...article.heroImage,
              width: media.width,
              height: media.height,
            };
          }
        }
        const [enriched] = await enrichArticlesWithTagHi([article]);
        return enriched ?? null;
      },
      null,
      "getBySlug"
    );
  }

  async getRelated(article: Article, limit: number = 4, locale?: Locale): Promise<Article[]> {
    const safeLimit = Math.max(0, limit);
    return this.withDbOrEmpty(
      async () => {
        const manualIds = article.relatedArticleIds ?? [];
        let manualRelated: Article[] = [];
        if (manualIds.length > 0) {
          const manualDocs = await ArticleModel.find({
            _id: { $in: manualIds },
            status: "published",
            publishedAt: { $lte: new Date() },
            slug: { $ne: article.slug },
            ...buildLocaleMongoFilter(locale),
          })
            .populate("author", AUTHOR_PUBLIC_SELECT)
            .lean();
          const byId = new Map(
            manualDocs.map((d) => [
              d._id.toString(),
              mapMongoDocToArticle(d as unknown as Record<string, unknown>),
            ])
          );
          manualRelated = manualIds
            .map((id) => byId.get(id))
            .filter((item): item is Article =>
              Boolean(item && (!locale || isArticleAvailableInLocale(item, locale)))
            );
        }

        if (manualRelated.length >= safeLimit) {
          return manualRelated.slice(0, safeLimit);
        }

        const excludeIds = new Set(manualRelated.map((a) => a.id));
        const docs = await ArticleModel.find({
          status: "published",
          publishedAt: { $lte: new Date() },
          slug: { $ne: article.slug },
          ...buildLocaleMongoFilter(locale),
        })
          .sort({ publishedAt: -1 })
          .limit(60)
          .populate("author", AUTHOR_PUBLIC_SELECT)
          .lean();

        const candidates = docs
          .map((d) => mapMongoDocToArticle(d as unknown as Record<string, unknown>))
          .filter(
            (a) => !excludeIds.has(a.id) && (!locale || isArticleAvailableInLocale(a, locale))
          );
        const autoRanked = rankRelatedArticles(
          article,
          candidates,
          Math.max(0, safeLimit - manualRelated.length)
        );
        return enrichArticlesWithTagHi([...manualRelated, ...autoRanked]);
      },
      [],
      "getRelated"
    );
  }

  async getShows(): Promise<Show[]> {
    return this.withDbOrEmpty(
      async () => {
        const docs = await ShowModel.find({
          published: { $ne: false },
          showOnHomepage: { $ne: false },
        })
          .sort({ order: 1 })
          .lean();
        return docs.map((d) => ({
          id: d._id.toString(),
          slug: d.slug,
          title: d.title,
          titleHi: d.titleHi ?? undefined,
          coverImage: d.coverImage || "",
          blurDataURL: d.blurDataURL ?? undefined,
          gradient: d.gradient as Show["gradient"],
          order: d.order,
          link: d.link || undefined,
          published: d.published !== false,
          showOnHomepage: d.showOnHomepage !== false,
          isSample: d.isSample === true,
        }));
      },
      [],
      "getShows"
    );
  }

  async getOriginals(limit?: number): Promise<Video[]> {
    return this.withDbOrEmpty(
      async () => {
        const q = VideoModel.find({
          published: { $ne: false },
          showOnHomepage: { $ne: false },
        }).sort({ order: 1 });
        if (limit !== undefined) q.limit(Math.max(0, limit));
        const docs = await q.lean();
        return docs.map((d) => ({
          id: d._id.toString(),
          slug: d.slug,
          title: d.title,
          titleHi: d.titleHi ?? undefined,
          tag: d.tag,
          tagHi: d.tagHi ?? undefined,
          thumbnail: d.thumbnail,
          blurDataURL: d.blurDataURL ?? undefined,
          youtubeUrl: d.youtubeUrl,
          durationLabel: d.durationLabel ?? undefined,
          published: d.published !== false,
          showOnHomepage: d.showOnHomepage !== false,
          isSample: d.isSample === true,
        }));
      },
      [],
      "getOriginals"
    );
  }

  async search(query: string, options: SearchFilterOptions = {}): Promise<Article[]> {
    const trimmed = query.trim();
    if (!trimmed) return [];

    return this.withDbOrEmpty(
      async () => {
        const nowFilter = { $lte: new Date() };
        const baseFilter: Record<string, unknown> = {
          status: "published",
          publishedAt: nowFilter,
          ...buildLocaleMongoFilter(options.locale),
        };
        if (options.category?.trim()) {
          baseFilter.category = options.category.trim().toLowerCase();
        }

        const containsDevanagari = /[\u0900-\u097F]/.test(trimmed);
        const tokens = trimmed
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 5)
          .map((tok) => tok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));

        let docs: Array<Record<string, unknown>> = [];

        if (!containsDevanagari) {
          try {
            const textDocs = await ArticleModel.find(
              { ...baseFilter, $text: { $search: trimmed } },
              { score: { $meta: "textScore" } }
            )
              .sort({ score: { $meta: "textScore" }, publishedAt: -1 })
              .limit(120)
              .populate("author", AUTHOR_PUBLIC_SELECT)
              .populate("coAuthors", AUTHOR_PUBLIC_SELECT)
              .lean();
            docs = textDocs as unknown as Array<Record<string, unknown>>;
          } catch {
            // Fall through to regex/in-memory query when text index is unavailable
          }
        }

        if (docs.length === 0 && tokens.length > 0) {
          const rx = new RegExp(tokens.join("|"), "i");
          const regexDocs = await ArticleModel.find({
            ...baseFilter,
            $or: [
              { title: rx },
              { excerpt: rx },
              { tag: rx },
              { tags: rx },
              { "translations.hi.title": rx },
              { "translations.hi.standfirst": rx },
              { "translations.hi.body": rx },
              { titleHi: rx },
              { excerptHi: rx },
            ],
          })
            .sort({ publishedAt: -1 })
            .limit(150)
            .populate("author", AUTHOR_PUBLIC_SELECT)
            .populate("coAuthors", AUTHOR_PUBLIC_SELECT)
            .lean();
          docs = regexDocs as unknown as Array<Record<string, unknown>>;
        }

        if (docs.length === 0) {
          const fallbackPool = await ArticleModel.find(baseFilter)
            .sort({ publishedAt: -1 })
            .limit(200)
            .populate("author", AUTHOR_PUBLIC_SELECT)
            .populate("coAuthors", AUTHOR_PUBLIC_SELECT)
            .lean();
          docs = fallbackPool as unknown as Array<Record<string, unknown>>;
        }

        const mapped = docs.map((d) => mapMongoDocToArticle(d));
        const enriched = await enrichArticlesWithTagHi(mapped);
        return filterArticlesByQuery(enriched, trimmed, options);
      },
      [],
      "search"
    );
  }
}

/**
 * Pure ranking helper: scores related candidates by same category (+4),
 * matching sub-tag/tags (+3 per overlap), and recency tie-breaker,
 * falling back to latest published stories cleanly.
 */
export function rankRelatedArticles(
  current: Article,
  candidates: readonly Article[],
  limit = 6
): Article[] {
  const currentTags = new Set(
    [current.tag, ...(current.tags ?? [])]
      .filter(Boolean)
      .map((t) => String(t).trim().toLowerCase())
  );

  return candidates
    .filter((item) => item.slug !== current.slug)
    .map((item) => {
      let score = item.category === current.category ? 4 : 0;
      const itemTags = [item.tag, ...(item.tags ?? [])]
        .filter(Boolean)
        .map((t) => String(t).trim().toLowerCase());
      for (const tag of itemTags) {
        if (currentTags.has(tag)) score += 3;
      }
      return { item, score, ts: new Date(item.publishedAt).getTime() };
    })
    .sort((a, b) => b.score - a.score || b.ts - a.ts)
    .slice(0, Math.max(0, limit))
    .map((entry) => entry.item);
}

export async function getTrendingArticles(
  repo: ArticleRepository,
  limit = 5,
  locale?: Locale
): Promise<Article[]> {
  if (!isDatabaseConfigured()) return [];
  try {
    await connectToDatabase();
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const recent = await ArticleModel.find(
      {
        status: "published",
        publishedAt: { $gte: sevenDaysAgo, $lte: now },
        ...buildLocaleMongoFilter(locale),
      },
      ARTICLE_CARD_PROJECTION
    )
      .sort({ views: -1, publishedAt: -1 })
      .limit(limit * 2)
      .populate("author", AUTHOR_CARD_SELECT)
      .lean();

    const mappedRecent = recent
      .map((d) => mapMongoDocToArticle(d as unknown as Record<string, unknown>))
      .filter((a) => !locale || isArticleAvailableInLocale(a, locale))
      .slice(0, limit);
    if (mappedRecent.length > 0) {
      return enrichArticlesWithTagHi(mappedRecent);
    }

    const topEver = await ArticleModel.find(
      {
        status: "published",
        publishedAt: { $lte: now },
        ...buildLocaleMongoFilter(locale),
      },
      ARTICLE_CARD_PROJECTION
    )
      .sort({ views: -1, publishedAt: -1 })
      .limit(limit * 2)
      .populate("author", AUTHOR_CARD_SELECT)
      .lean();
    const mappedTop = topEver
      .map((d) => mapMongoDocToArticle(d as unknown as Record<string, unknown>))
      .filter((a) => !locale || isArticleAvailableInLocale(a, locale))
      .slice(0, limit);
    if (mappedTop.length > 0) {
      return enrichArticlesWithTagHi(mappedTop);
    }
    return [];
  } catch (error) {
    console.error("[Khabar By GenZ] Failed loading trending articles:", error);
    return repo.getLatest(limit, locale).catch(() => []);
  }
}

export async function getAuthorBySlugWithArticles(
  slug: string,
  _repo: ArticleRepository,
  page = 1,
  limit = 12,
  locale?: Locale,
  sort: "latest" | "popular" = "latest"
) {
  if (!isDatabaseConfigured()) return null;
  try {
    await connectToDatabase();
    const user = await UserModel.findOne({ slug }).lean();
    if (!user) return null;
    const nowFilter = { $lte: new Date() };
    const sortSpec: Record<string, 1 | -1> =
      sort === "popular" ? { views: -1, publishedAt: -1 } : { publishedAt: -1 };
    const offset = Math.max(0, (page - 1) * limit);
    const baseFilter = {
      author: user._id,
      status: "published" as const,
      publishedAt: nowFilter,
      ...buildLocaleMongoFilter(locale),
    };
    const [total, docs] = await Promise.all([
      ArticleModel.countDocuments(baseFilter),
      ArticleModel.find(baseFilter, ARTICLE_CARD_PROJECTION)
        .sort(sortSpec)
        .skip(offset)
        .limit(Math.max(1, limit))
        .populate("author", AUTHOR_CARD_SELECT)
        .lean(),
    ]);

    const matched = await enrichArticlesWithTagHi(
      docs
        .map((d) => mapMongoDocToArticle(d as unknown as Record<string, unknown>))
        .filter((a) => !locale || isArticleAvailableInLocale(a, locale))
    );

    return {
      author: {
        id: user._id.toString(),
        name: user.name,
        nameHi: (user as { nameHi?: string }).nameHi || "",
        slug: user.slug,
        avatar: user.avatar,
        bio: user.bio,
        bioHi: (user as { bioHi?: string }).bioHi || "",
        publicEmail: (user as { publicEmail?: string }).publicEmail || "",
        title: user.authorTitle?.trim() || "Correspondent",
        titleHi: (user as { authorTitleHi?: string }).authorTitleHi || "",
        socials: {
          x: user.socials?.x || "",
          instagram: user.socials?.instagram || "",
          linkedin: user.socials?.linkedin || "",
          facebook: (user.socials as { facebook?: string } | undefined)?.facebook || "",
        },
      },
      articles: matched,
      total: Math.max(total, matched.length),
    };
  } catch (error) {
    console.error("[Khabar By GenZ] Failed loading author archive:", error);
    return null;
  }
}

export interface ApprovedTeamMemberDto {
  id: string;
  name: string;
  nameHi: string;
  slug: string;
  avatar: string;
  bio: string;
  bioHi: string;
  publicEmail: string;
  socials: {
    x?: string;
    instagram?: string;
    linkedin?: string;
    facebook?: string;
  };
}

/** Returns only the seven approved editorial journalists in canonical order. */
export async function getApprovedTeamMembers(): Promise<ApprovedTeamMemberDto[]> {
  if (!isDatabaseConfigured()) {
    return APPROVED_TEAM_ROSTER.map((m) => ({
      id: m.slug,
      name: m.name,
      nameHi: m.nameHi || "",
      slug: m.slug,
      avatar: "",
      bio: m.bio,
      bioHi: "",
      publicEmail: m.publicEmail,
      socials: { ...m.socials },
    }));
  }

  try {
    return await withDatabaseRetry(async () => {
      const docs = await UserModel.find({
        slug: { $in: [...APPROVED_TEAM_SLUGS] },
        status: { $ne: "inactive" },
      })
        .select("name nameHi slug avatar bio bioHi publicEmail socials")
        .lean();

      const bySlug = new Map(docs.map((d) => [d.slug, d]));

      return APPROVED_TEAM_ROSTER.map((fallback) => {
        const doc = bySlug.get(fallback.slug);
        if (!doc) {
          return {
            id: fallback.slug,
            name: fallback.name,
            nameHi: fallback.nameHi || "",
            slug: fallback.slug,
            avatar: "",
            bio: fallback.bio,
            bioHi: "",
            publicEmail: fallback.publicEmail,
            socials: { ...fallback.socials },
          };
        }
        const socials = (doc.socials as Record<string, string> | undefined) ?? {};
        const docPublicEmail = (doc as { publicEmail?: string }).publicEmail?.trim() || "";
        return {
          id: doc._id.toString(),
          name: doc.name || fallback.name,
          nameHi: (doc as { nameHi?: string }).nameHi || fallback.nameHi || "",
          slug: doc.slug,
          avatar: doc.avatar || "",
          bio: doc.bio?.trim() || fallback.bio,
          bioHi: (doc as { bioHi?: string }).bioHi?.trim() || "",
          publicEmail: docPublicEmail,
          socials: {
            x: socials.x || "",
            instagram: socials.instagram || "",
            linkedin: socials.linkedin || "",
            facebook: socials.facebook || "",
          },
        };
      }).sort(
        (a, b) => (APPROVED_TEAM_ORDER_MAP[a.slug] ?? 99) - (APPROVED_TEAM_ORDER_MAP[b.slug] ?? 99)
      );
    });
  } catch (error) {
    console.error("[Khabar By GenZ] Failed loading approved team members:", error);
    return APPROVED_TEAM_ROSTER.map((m) => ({
      id: m.slug,
      name: m.name,
      nameHi: m.nameHi || "",
      slug: m.slug,
      avatar: "",
      bio: m.bio,
      bioHi: "",
      publicEmail: m.publicEmail,
      socials: { ...m.socials },
    }));
  }
}

export async function getCachedPublicCategoryMeta(
  slug: string,
  fallbackConfig: CategoryConfig | undefined
): Promise<CategoryConfig | undefined> {
  if (!isDatabaseConfigured()) return fallbackConfig;
  try {
    await connectToDatabase();
    const doc = await CategoryModel.findOne({ slug, status: "active" }).lean();
    if (!doc) return fallbackConfig;
    const raw = doc as {
      descriptionHi?: string;
      showOnHomepage?: boolean;
      legacySlugs?: string[];
    };
    return {
      id: doc.slug as CategorySlug,
      slug: doc.slug as CategorySlug,
      label: doc.label,
      labelHi: doc.labelHi || fallbackConfig?.labelHi,
      description: doc.description,
      descriptionHi: raw.descriptionHi || fallbackConfig?.descriptionHi,
      subTopics: doc.subTags,
      color: doc.color,
      showInNav: doc.showInNav !== false,
      showOnHomepage: raw.showOnHomepage !== false,
      order: doc.order,
      legacySlugs: Array.isArray(raw.legacySlugs) ? raw.legacySlugs : fallbackConfig?.legacySlugs,
    };
  } catch {
    return fallbackConfig;
  }
}

export async function findCanonicalSlugForLegacyCategory(
  legacySlug: string
): Promise<string | null> {
  const normalized = legacySlug.trim().toLowerCase();
  if (!normalized || !isDatabaseConfigured()) return null;
  try {
    await connectToDatabase();
    const match = await CategoryModel.findOne({
      legacySlugs: normalized,
      status: "active",
    })
      .select("slug")
      .lean();
    return match?.slug ?? null;
  } catch {
    return null;
  }
}

export async function getPublishedArticlesByIdsOrSlugs(
  identifiers: readonly string[],
  locale?: Locale
): Promise<Article[]> {
  const cleanIds = identifiers
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 100);
  if (cleanIds.length === 0 || !isDatabaseConfigured()) return [];

  try {
    await connectToDatabase();
    const objectIds = cleanIds.filter((id) => Types.ObjectId.isValid(id));
    const slugs = cleanIds.filter((id) => !Types.ObjectId.isValid(id));
    const orClauses: Array<Record<string, unknown>> = [];
    if (objectIds.length > 0) orClauses.push({ _id: { $in: objectIds } });
    if (slugs.length > 0) orClauses.push({ slug: { $in: slugs } });
    if (orClauses.length === 0) return [];

    const docs = await ArticleModel.find({
      $or: orClauses,
      status: "published",
      publishedAt: { $lte: new Date() },
      ...buildLocaleMongoFilter(locale),
    })
      .populate("author", AUTHOR_PUBLIC_SELECT)
      .populate("coAuthors", AUTHOR_PUBLIC_SELECT)
      .lean();

    const mapped = docs.map((d) => mapMongoDocToArticle(d as unknown as Record<string, unknown>));
    const byId = new Map<string, Article>();
    const bySlug = new Map<string, Article>();
    for (const a of mapped) {
      byId.set(a.id, a);
      bySlug.set(a.slug, a);
    }

    const ordered: Article[] = [];
    const seen = new Set<string>();
    for (const ident of cleanIds) {
      const found = byId.get(ident) ?? bySlug.get(ident);
      if (found && !seen.has(found.id)) {
        seen.add(found.id);
        ordered.push(found);
      }
    }
    return enrichArticlesWithTagHi(ordered);
  } catch (error) {
    console.error("[Khabar By GenZ] Failed loading saved articles by ID:", error);
    return [];
  }
}

export async function doesPublicTagExist(tagSlug: string): Promise<boolean> {
  const normalized = tagSlug.trim().toLowerCase();
  if (!normalized || !isDatabaseConfigured()) return false;
  try {
    await connectToDatabase();
    const existing = await TagModel.findOne({ slug: normalized }).select("_id").lean();
    if (existing) return true;

    const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const spaced = normalized.replace(/-/g, " ").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const articleMatch = await ArticleModel.findOne({
      status: "published",
      publishedAt: { $lte: new Date() },
      $or: [
        { tag: { $regex: new RegExp(`^(${escaped}|${spaced})$`, "i") } },
        { tags: { $regex: new RegExp(`^(${escaped}|${spaced})$`, "i") } },
      ],
    })
      .select("_id")
      .lean();
    return Boolean(articleMatch);
  } catch {
    return false;
  }
}

export async function getPublishedArchiveArticles(options: {
  category?: string;
  tag?: string;
  authorSlug?: string;
  sort?: "latest" | "popular";
  locale?: Locale;
  page?: number;
  limit?: number;
}): Promise<{ items: Article[]; total: number; hasMore: boolean }> {
  if (!isDatabaseConfigured()) {
    return { items: [], total: 0, hasMore: false };
  }

  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(50, Math.max(1, options.limit ?? 12));
  const offset = (page - 1) * limit;
  const sortMode = options.sort === "popular" ? "popular" : "latest";
  const sortSpec: Record<string, 1 | -1> =
    sortMode === "popular" ? { views: -1, publishedAt: -1 } : { publishedAt: -1 };

  try {
    await connectToDatabase();
    const andClauses: Array<Record<string, unknown>> = [
      {
        status: "published",
        publishedAt: { $lte: new Date() },
      },
    ];

    const localeFilter = buildLocaleMongoFilter(options.locale);
    if (Object.keys(localeFilter).length > 0) {
      andClauses.push(localeFilter);
    }

    if (options.category?.trim()) {
      andClauses.push({ category: options.category.trim().toLowerCase() });
    }

    if (options.authorSlug?.trim()) {
      const user = await UserModel.findOne({ slug: options.authorSlug.trim() })
        .select("_id")
        .lean();
      if (!user) {
        return { items: [], total: 0, hasMore: false };
      }
      andClauses.push({ author: user._id });
    }

    if (options.tag?.trim()) {
      const rawTag = options.tag.trim();
      const escapedRaw = rawTag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const spaced = rawTag.replace(/-/g, " ").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      andClauses.push({
        $or: [
          { tag: { $regex: new RegExp(`^(${escapedRaw}|${spaced})$`, "i") } },
          { tags: { $regex: new RegExp(`^(${escapedRaw}|${spaced})$`, "i") } },
        ],
      });
    }

    const filter = { $and: andClauses };
    const [total, docs] = await Promise.all([
      ArticleModel.countDocuments(filter),
      ArticleModel.find(filter, ARTICLE_CARD_PROJECTION)
        .sort(sortSpec)
        .skip(offset)
        .limit(limit)
        .populate("author", AUTHOR_CARD_SELECT)
        .lean(),
    ]);

    const matched = docs
      .map((d) => mapMongoDocToArticle(d as unknown as Record<string, unknown>))
      .filter((a) => !options.locale || isArticleAvailableInLocale(a, options.locale));

    const items = await enrichArticlesWithTagHi(matched);
    const effectiveTotal = Math.max(total, offset + items.length);

    return {
      items,
      total: effectiveTotal,
      hasMore: offset + items.length < effectiveTotal,
    };
  } catch (error) {
    console.error("[Khabar By GenZ] Failed loading archive articles:", error);
    return { items: [], total: 0, hasMore: false };
  }
}

export async function getAdjacentCategoryArticlesQuery(
  category: string,
  publishedAtIso: string,
  currentSlug: string,
  locale?: Locale
): Promise<{ prev: Article | null; next: Article | null }> {
  if (!isDatabaseConfigured()) return { prev: null, next: null };
  try {
    await connectToDatabase();
    const pubDate = new Date(publishedAtIso);
    const now = new Date();
    const base = {
      status: "published" as const,
      category,
      slug: { $ne: currentSlug },
      ...buildLocaleMongoFilter(locale),
    };
    const [prevDoc, nextDoc] = await Promise.all([
      ArticleModel.findOne(
        { ...base, publishedAt: { $gt: pubDate, $lte: now } },
        ARTICLE_CARD_PROJECTION
      )
        .sort({ publishedAt: 1, _id: 1 })
        .populate("author", AUTHOR_CARD_SELECT)
        .lean(),
      ArticleModel.findOne({ ...base, publishedAt: { $lt: pubDate } }, ARTICLE_CARD_PROJECTION)
        .sort({ publishedAt: -1, _id: -1 })
        .populate("author", AUTHOR_CARD_SELECT)
        .lean(),
    ]);
    return {
      prev: prevDoc ? mapMongoDocToArticle(prevDoc as unknown as Record<string, unknown>) : null,
      next: nextDoc ? mapMongoDocToArticle(nextDoc as unknown as Record<string, unknown>) : null,
    };
  } catch {
    return { prev: null, next: null };
  }
}

export interface SitemapArticleEntry {
  slug: string;
  category: string;
  authorSlug?: string;
  publishedAt: string;
  updatedAt: string;
  title: string;
  titleHi: string;
  enIndexable: boolean;
  hiIndexable: boolean;
}

export async function getPublishedSitemapEntries(
  indexAutoTranslated: boolean
): Promise<SitemapArticleEntry[]> {
  if (!isDatabaseConfigured()) return [];
  try {
    await connectToDatabase();
    const docs = await ArticleModel.find(
      { status: "published", publishedAt: { $lte: new Date() } },
      {
        slug: 1,
        category: 1,
        author: 1,
        publishedAt: 1,
        updatedAt: 1,
        title: 1,
        titleHi: 1,
        "translations.en.title": 1,
        "translations.en.source": 1,
        "translations.en.reviewed": 1,
        "translations.hi.title": 1,
        "translations.hi.source": 1,
        "translations.hi.reviewed": 1,
        enHasBody: { $gt: [{ $strLenCP: { $ifNull: ["$body", ""] } }, 0] },
        hiHasBody: {
          $or: [
            { $gt: [{ $strLenCP: { $ifNull: ["$translations.hi.body", ""] } }, 0] },
            { $gt: [{ $strLenCP: { $ifNull: ["$bodyHi", ""] } }, 0] },
          ],
        },
      }
    )
      .populate("author", "slug")
      .sort({ publishedAt: -1 })
      .limit(1000)
      .lean();

    return docs.map((d) => {
      const raw = d as unknown as {
        slug: string;
        category: string;
        author?: { slug?: string } | string;
        publishedAt: Date | string;
        updatedAt?: Date | string;
        title?: string;
        titleHi?: string;
        enHasBody?: boolean;
        hiHasBody?: boolean;
        translations?: {
          en?: { title?: string; source?: string; reviewed?: boolean };
          hi?: { title?: string; source?: string; reviewed?: boolean };
        };
      };
      const enTitle = (raw.translations?.en?.title || raw.title || "").trim();
      const hiTitle = (raw.translations?.hi?.title || raw.titleHi || "").trim();
      const enSource = raw.translations?.en?.source;
      const hiSource = raw.translations?.hi?.source;
      const enIndexable =
        Boolean(enTitle && raw.enHasBody) &&
        (indexAutoTranslated || enSource !== "auto" || Boolean(raw.translations?.en?.reviewed));
      const hiIndexable =
        Boolean(hiTitle && raw.hiHasBody) &&
        (indexAutoTranslated || hiSource !== "auto" || Boolean(raw.translations?.hi?.reviewed));

      return {
        slug: raw.slug,
        category: raw.category,
        authorSlug:
          typeof raw.author === "object" && raw.author?.slug ? raw.author.slug : undefined,
        publishedAt: new Date(raw.publishedAt).toISOString(),
        updatedAt: new Date(raw.updatedAt || raw.publishedAt).toISOString(),
        title: enTitle,
        titleHi: hiTitle,
        enIndexable,
        hiIndexable,
      };
    });
  } catch (error) {
    console.error("[Khabar By GenZ] Failed loading sitemap entries:", error);
    return [];
  }
}
