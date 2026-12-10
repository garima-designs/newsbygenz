import { normalizeBodyToParagraphs } from "@/lib/editorial";
import { filterArticlesByQuery, type SearchFilterOptions } from "@/features/search/search.utils";
import { HERO_FEATURED_SLOTS, HERO_SIDE_CARD_COUNT, SECTION_CAROUSEL_LIMIT } from "@/lib/constants";
import { connectToDatabase, isDatabaseConfigured } from "@/server/db/connect";
import {
  ArticleModel,
  AuditLogModel,
  CategoryModel,
  ShowModel,
  UserModel,
  VideoModel,
} from "@/server/models";
import type { ArticleRepository, CategoryQueryOptions } from "@/services/articles.repository";
import type { Article, CategoryConfig, CategorySlug, Show, Video } from "@/types";
import { invalidateContentTags } from "@/server/services/revalidate";

let loggedDbWarning = false;

function warnDbUnavailableOnce(reason: string) {
  if (!loggedDbWarning && process.env.NODE_ENV !== "test") {
    loggedDbWarning = true;
    console.warn(
      `[Khabar By GenZ] MongoDB unavailable (serving empty state, no fake articles): ${reason}`
    );
  }
}

interface PopulatedAuthor {
  _id?: { toString(): string };
  name?: string;
  slug?: string;
  avatar?: string;
  bio?: string;
  authorTitle?: string;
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

  const hiTitle = rawHi.title ? String(rawHi.title) : doc.titleHi ? String(doc.titleHi) : undefined;
  const hiStandfirst = rawHi.standfirst
    ? String(rawHi.standfirst)
    : doc.excerptHi
      ? String(doc.excerptHi)
      : undefined;
  const hiBody = rawHi.body ? String(rawHi.body) : doc.bodyHi ? String(doc.bodyHi) : undefined;
  const hiHighlight = rawHi.heroHighlight
    ? String(rawHi.heroHighlight)
    : doc.titleHighlightHi
      ? String(doc.titleHighlightHi)
      : undefined;
  const hiPullQuote = rawHi.pullQuote
    ? String(rawHi.pullQuote)
    : doc.pullQuoteHi
      ? String(doc.pullQuoteHi)
      : undefined;

  return {
    id: String(doc._id ?? ""),
    slug: String(doc.slug ?? ""),
    title: String(doc.title ?? ""),
    titleHi: hiTitle,
    titleHighlight: doc.titleHighlight ? String(doc.titleHighlight) : undefined,
    titleHighlightHi: hiHighlight,
    excerpt: String(doc.excerpt ?? ""),
    excerptHi: hiStandfirst,
    body: bodyParagraphs.length > 0 ? bodyParagraphs : [String(doc.excerpt ?? "")],
    bodyHtml,
    bodyHi: hiBody,
    language: doc.language === "hi" ? "hi" : "en",
    displayMode: doc.displayMode === "stacked" ? "stacked" : "toggle",
    translations: {
      hi: {
        title: hiTitle ?? "",
        standfirst: hiStandfirst ?? "",
        body: hiBody ?? "",
        keyPoints: Array.isArray(rawHi.keyPoints) ? rawHi.keyPoints.map(String) : [],
        pullQuote: hiPullQuote ?? "",
        coverAlt: rawHi.coverAlt ? String(rawHi.coverAlt) : "",
        coverCaption: rawHi.coverCaption ? String(rawHi.coverCaption) : "",
        seoTitle: rawHi.seoTitle ? String(rawHi.seoTitle) : "",
        seoDescription: rawHi.seoDescription ? String(rawHi.seoDescription) : "",
        heroHighlight: hiHighlight ?? "",
        status:
          rawHi.status === "ready" || rawHi.status === "draft"
            ? rawHi.status
            : hiTitle && hiBody
              ? "ready"
              : hiTitle || hiStandfirst || hiBody
                ? "draft"
                : "empty",
        readTimeMinutes:
          typeof rawHi.readTimeMinutes === "number" ? rawHi.readTimeMinutes : undefined,
      },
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
      slug: authorRaw?.slug || undefined,
      avatar: authorRaw?.avatar || "/brand/logo-app-icon.png",
      bio: authorRaw?.bio || undefined,
      title: authorRaw?.authorTitle || undefined,
    },
    coAuthors: coAuthorsRaw
      .filter((c) => c && typeof c === "object" && c.name)
      .map((c) => ({
        id: c._id ? c._id.toString() : undefined,
        name: c.name || "Contributor",
        slug: c.slug || undefined,
        avatar: c.avatar || "/brand/logo-app-icon.png",
        bio: c.bio || undefined,
        title: c.authorTitle || undefined,
      })),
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
        x: Number(focal.x ?? 50),
        y: Number(focal.y ?? 45),
      },
      blurDataURL: hero.blurDataURL ? String(hero.blurDataURL) : undefined,
    },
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
    })
      .select("_id author title slug category tags scheduledAt")
      .lean();

    if (dueDocs.length === 0) return 0;

    for (const doc of dueDocs) {
      const effectivePubAt = doc.scheduledAt ? new Date(doc.scheduledAt) : now;
      await ArticleModel.updateOne(
        { _id: doc._id, status: "scheduled" },
        {
          $set: {
            status: "published",
            publishedAt: effectivePubAt,
          },
        }
      );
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
      await connectToDatabase();
      return await dbFn();
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Database unavailable";
      console.error(`[Khabar By GenZ] MongoDB query "${label}" failed: ${msg}`);
      return emptyValue;
    }
  }

  async getHeroArticles(): Promise<Article[]> {
    return this.withDbOrEmpty(
      async () => {
        const docs = await ArticleModel.find({
          status: "published",
          publishedAt: { $lte: new Date() },
          isFeatured: true,
        })
          .sort({ featuredOrder: 1, publishedAt: -1 })
          .limit(HERO_FEATURED_SLOTS)
          .populate("author", "name slug avatar bio authorTitle")
          .lean();
        return docs.map((d) => mapMongoDocToArticle(d as unknown as Record<string, unknown>));
      },
      [],
      "getHeroArticles"
    );
  }

  async getHeroSideArticles(): Promise<Article[]> {
    return this.withDbOrEmpty(
      async () => {
        const hero = await this.getHeroArticles();
        const heroSlugs = hero.map((a) => a.slug);
        const docs = await ArticleModel.find({
          status: "published",
          publishedAt: { $lte: new Date() },
          slug: { $nin: heroSlugs },
        })
          .sort({ publishedAt: -1 })
          .limit(HERO_SIDE_CARD_COUNT)
          .populate("author", "name slug avatar bio authorTitle")
          .lean();
        return docs.map((d) => mapMongoDocToArticle(d as unknown as Record<string, unknown>));
      },
      [],
      "getHeroSideArticles"
    );
  }

  async getLatest(limit: number = SECTION_CAROUSEL_LIMIT): Promise<Article[]> {
    const safeLimit = Math.max(0, limit);
    return this.withDbOrEmpty(
      async () => {
        const docs = await ArticleModel.find({
          status: "published",
          publishedAt: { $lte: new Date() },
        })
          .sort({ publishedAt: -1, _id: -1 })
          .populate("author", "name slug avatar bio authorTitle")
          .lean();

        return docs
          .map((d) => mapMongoDocToArticle(d as unknown as Record<string, unknown>))
          .sort((a, b) => {
            const ao = a.latestOrder ?? Number.MAX_SAFE_INTEGER;
            const bo = b.latestOrder ?? Number.MAX_SAFE_INTEGER;
            if (ao !== bo) return ao - bo;
            return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
          })
          .slice(0, safeLimit);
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
    return this.withDbOrEmpty(
      async () => {
        const query = ArticleModel.find({
          status: "published",
          publishedAt: { $lte: new Date() },
          category: slug,
        })
          .sort({ publishedAt: -1 })
          .skip(offset)
          .populate("author", "name slug avatar bio authorTitle");
        if (limit !== undefined) query.limit(limit);
        const docs = await query.lean();
        return docs.map((d) => mapMongoDocToArticle(d as unknown as Record<string, unknown>));
      },
      [],
      "getByCategory"
    );
  }

  async getByTag(
    tag: string,
    limit: number = SECTION_CAROUSEL_LIMIT,
    category?: CategorySlug
  ): Promise<Article[]> {
    const safeLimit = Math.max(0, limit);
    return this.withDbOrEmpty(
      async () => {
        const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const filter: Record<string, unknown> = {
          status: "published",
          publishedAt: { $lte: new Date() },
          $or: [
            { tag: { $regex: new RegExp(`^${escaped}$`, "i") } },
            { tags: { $regex: new RegExp(`^${escaped}$`, "i") } },
          ],
        };
        if (category) filter.category = category;
        const docs = await ArticleModel.find(filter)
          .sort({ publishedAt: -1 })
          .limit(safeLimit)
          .populate("author", "name slug avatar bio authorTitle")
          .lean();
        return docs.map((d) => mapMongoDocToArticle(d as unknown as Record<string, unknown>));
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
          .populate("author", "name slug avatar bio authorTitle")
          .populate("coAuthors", "name slug avatar bio authorTitle")
          .lean();
        if (!doc) return null;
        return mapMongoDocToArticle(doc as unknown as Record<string, unknown>);
      },
      null,
      "getBySlug"
    );
  }

  async getRelated(article: Article, limit: number = 4): Promise<Article[]> {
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
          })
            .populate("author", "name slug avatar bio authorTitle")
            .lean();
          const byId = new Map(
            manualDocs.map((d) => [
              d._id.toString(),
              mapMongoDocToArticle(d as unknown as Record<string, unknown>),
            ])
          );
          manualRelated = manualIds
            .map((id) => byId.get(id))
            .filter((item): item is Article => Boolean(item));
        }

        if (manualRelated.length >= safeLimit) {
          return manualRelated.slice(0, safeLimit);
        }

        const excludeIds = new Set(manualRelated.map((a) => a.id));
        const docs = await ArticleModel.find({
          status: "published",
          publishedAt: { $lte: new Date() },
          slug: { $ne: article.slug },
        })
          .sort({ publishedAt: -1 })
          .limit(40)
          .populate("author", "name slug avatar bio authorTitle")
          .lean();

        const candidates = docs
          .map((d) => mapMongoDocToArticle(d as unknown as Record<string, unknown>))
          .filter((a) => !excludeIds.has(a.id));
        const autoRanked = rankRelatedArticles(
          article,
          candidates,
          Math.max(0, safeLimit - manualRelated.length)
        );
        return [...manualRelated, ...autoRanked];
      },
      [],
      "getRelated"
    );
  }

  async getShows(): Promise<Show[]> {
    return this.withDbOrEmpty(
      async () => {
        const docs = await ShowModel.find().sort({ order: 1 }).lean();
        return docs.map((d) => ({
          id: d._id.toString(),
          slug: d.slug,
          title: d.title,
          titleHi: d.titleHi ?? undefined,
          coverImage: d.coverImage,
          blurDataURL: d.blurDataURL ?? undefined,
          gradient: d.gradient as Show["gradient"],
          order: d.order,
        }));
      },
      [],
      "getShows"
    );
  }

  async getOriginals(limit?: number): Promise<Video[]> {
    return this.withDbOrEmpty(
      async () => {
        const q = VideoModel.find().sort({ order: 1 });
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
        }));
      },
      [],
      "getOriginals"
    );
  }

  async search(query: string, options: SearchFilterOptions = {}): Promise<Article[]> {
    const allPublished = await this.getLatest(200);
    return filterArticlesByQuery(allPublished, query, options);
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

export async function getTrendingArticles(repo: ArticleRepository, limit = 5): Promise<Article[]> {
  if (!isDatabaseConfigured()) return [];
  try {
    await connectToDatabase();
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const recent = await ArticleModel.find({
      status: "published",
      publishedAt: { $gte: sevenDaysAgo, $lte: now },
    })
      .sort({ views: -1, publishedAt: -1 })
      .limit(limit)
      .populate("author", "name slug avatar bio authorTitle")
      .lean();

    if (recent.length > 0) {
      return recent.map((d) => mapMongoDocToArticle(d as unknown as Record<string, unknown>));
    }

    const topEver = await ArticleModel.find({
      status: "published",
      publishedAt: { $lte: now },
    })
      .sort({ views: -1, publishedAt: -1 })
      .limit(limit)
      .populate("author", "name slug avatar bio authorTitle")
      .lean();
    if (topEver.length > 0) {
      return topEver.map((d) => mapMongoDocToArticle(d as unknown as Record<string, unknown>));
    }
    return [];
  } catch (error) {
    console.error("[Khabar By GenZ] Failed loading trending articles:", error);
    return repo.getLatest(limit).catch(() => []);
  }
}

export async function getAuthorBySlugWithArticles(
  slug: string,
  _repo: ArticleRepository,
  page = 1,
  limit = 12
) {
  if (!isDatabaseConfigured()) return null;
  try {
    await connectToDatabase();
    const user = await UserModel.findOne({ slug }).lean();
    if (!user) return null;
    const nowFilter = { $lte: new Date() };
    const total = await ArticleModel.countDocuments({
      author: user._id,
      status: "published",
      publishedAt: nowFilter,
    });
    const docs = await ArticleModel.find({
      author: user._id,
      status: "published",
      publishedAt: nowFilter,
    })
      .sort({ publishedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("author", "name slug avatar bio authorTitle")
      .lean();

    return {
      author: {
        id: user._id.toString(),
        name: user.name,
        slug: user.slug,
        avatar: user.avatar,
        bio: user.bio,
        title: user.authorTitle,
        socials: user.socials || {},
      },
      articles: docs.map((d) => mapMongoDocToArticle(d as unknown as Record<string, unknown>)),
      total,
    };
  } catch (error) {
    console.error("[Khabar By GenZ] Failed loading author archive:", error);
    return null;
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
    return {
      id: doc.slug as CategorySlug,
      slug: doc.slug as CategorySlug,
      label: doc.label,
      description: doc.description,
      subTopics: doc.subTags,
    };
  } catch {
    return fallbackConfig;
  }
}
