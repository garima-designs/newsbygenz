import { normalizeBodyToParagraphs } from "@/lib/editorial";
import { filterArticlesByQuery, type SearchFilterOptions } from "@/features/search/search.utils";
import { HERO_FEATURED_SLOTS, HERO_SIDE_CARD_COUNT, SECTION_CAROUSEL_LIMIT } from "@/lib/constants";
import { connectToDatabase, isDatabaseConfigured } from "@/server/db/connect";
import { ArticleModel, CategoryModel, ShowModel, UserModel, VideoModel } from "@/server/models";
import type { ArticleRepository, CategoryQueryOptions } from "@/services/articles.repository";
import type { Article, CategoryConfig, CategorySlug, Show, Video } from "@/types";
import { invalidateContentTags } from "@/server/services/revalidate";

let loggedFallbackWarning = false;

function warnMockFallbackOnce(reason: string) {
  if (!loggedFallbackWarning && process.env.NODE_ENV !== "test") {
    loggedFallbackWarning = true;
    console.warn(`[Khabar By GenZ] Falling back to MockArticleRepository: ${reason}`);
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
  const bodyHtml = typeof doc.body === "string" ? doc.body : "";
  const bodyParagraphs = normalizeBodyToParagraphs(bodyHtml);

  const hero = (doc.heroImage as Record<string, unknown> | undefined) ?? {};
  const thumb = (doc.thumbnail as Record<string, unknown> | undefined) ?? {};
  const focal = (hero.focalPoint as Record<string, unknown> | undefined) ?? {};
  const seo = (doc.seo as Record<string, unknown> | undefined) ?? {};

  return {
    id: String(doc._id ?? ""),
    slug: String(doc.slug ?? ""),
    title: String(doc.title ?? ""),
    titleHi: doc.titleHi ? String(doc.titleHi) : undefined,
    titleHighlight: doc.titleHighlight ? String(doc.titleHighlight) : undefined,
    titleHighlightHi: doc.titleHighlightHi ? String(doc.titleHighlightHi) : undefined,
    excerpt: String(doc.excerpt ?? ""),
    excerptHi: doc.excerptHi ? String(doc.excerptHi) : undefined,
    body: bodyParagraphs.length > 0 ? bodyParagraphs : [String(doc.excerpt ?? "")],
    bodyHtml,
    bodyHi: doc.bodyHi ? String(doc.bodyHi) : undefined,
    language: doc.language === "hi" ? "hi" : "en",
    keyPoints: Array.isArray(doc.keyPoints) ? doc.keyPoints.map(String) : undefined,
    pullQuote: doc.pullQuote ? String(doc.pullQuote) : undefined,
    pullQuoteHi: doc.pullQuoteHi ? String(doc.pullQuoteHi) : undefined,
    category: String(doc.category ?? "politiq") as CategorySlug,
    tag: doc.tag ? String(doc.tag) : undefined,
    tagHi: doc.tagHi ? String(doc.tagHi) : undefined,
    tags: Array.isArray(doc.tags) ? doc.tags.map(String) : [],
    author: {
      id: authorRaw?._id ? authorRaw._id.toString() : undefined,
      name: authorRaw?.name || "Khabar Desk",
      slug: authorRaw?.slug || undefined,
      avatar: authorRaw?.avatar || "/mock/authors/aanya-sharma-192.webp",
      bio: authorRaw?.bio || undefined,
      title: authorRaw?.authorTitle || undefined,
    },
    authorHi: doc.authorHi ? String(doc.authorHi) : undefined,
    readTimeMinutes: Number(doc.readTimeMinutes ?? 4),
    publishedAt: doc.publishedAt
      ? new Date(doc.publishedAt as string | Date).toISOString()
      : doc.createdAt
        ? new Date(doc.createdAt as string | Date).toISOString()
        : "1970-01-01T00:00:00.000Z",
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt as string | Date).toISOString() : undefined,
    heroImage: {
      src: String(hero.src ?? "/mock/articles/youth-push-digital-privacy-bill-hero.webp"),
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
      src: String(thumb.src ?? hero.src ?? "/mock/cards/youth-push-digital-privacy-bill-card.webp"),
      alt: String(thumb.alt ?? doc.title ?? ""),
      blurDataURL: thumb.blurDataURL ? String(thumb.blurDataURL) : undefined,
    },
    isFeatured: Boolean(doc.isFeatured),
    featuredOrder: Number(doc.featuredOrder ?? 0),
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
      .select("_id slug category tags")
      .lean();

    if (dueDocs.length === 0) return 0;

    for (const doc of dueDocs) {
      await ArticleModel.updateOne(
        { _id: doc._id, status: "scheduled" },
        {
          $set: {
            status: "published",
            publishedAt: now,
          },
        }
      );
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
  private readonly fallback: ArticleRepository;

  constructor(fallback: ArticleRepository) {
    this.fallback = fallback;
  }

  private async withDbOrFallback<T>(
    dbFn: () => Promise<T>,
    fallbackFn: () => Promise<T>
  ): Promise<T> {
    if (!isDatabaseConfigured()) {
      warnMockFallbackOnce("MONGODB_URI is not configured.");
      return fallbackFn();
    }
    try {
      await connectToDatabase();
      return await dbFn();
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Database unavailable";
      const isProdRuntime =
        process.env.NODE_ENV === "production" &&
        process.env.NEXT_PHASE !== "phase-production-build" &&
        process.env.ALLOW_MOCK_FALLBACK !== "true";

      if (isProdRuntime) {
        console.error(`[Khabar By GenZ] CRITICAL MongoDB failure in production: ${msg}`);
        throw error;
      }

      warnMockFallbackOnce(msg);
      return fallbackFn();
    }
  }

  async getHeroArticles(): Promise<Article[]> {
    return this.withDbOrFallback(
      async () => {
        const docs = await ArticleModel.find({ status: "published", isFeatured: true })
          .sort({ featuredOrder: 1, publishedAt: -1 })
          .limit(HERO_FEATURED_SLOTS)
          .populate("author", "name slug avatar bio authorTitle")
          .lean();
        if (docs.length === 0) return this.fallback.getHeroArticles();
        return docs.map((d) => mapMongoDocToArticle(d as unknown as Record<string, unknown>));
      },
      () => this.fallback.getHeroArticles()
    );
  }

  async getHeroSideArticles(): Promise<Article[]> {
    return this.withDbOrFallback(
      async () => {
        const hero = await this.getHeroArticles();
        const heroSlugs = hero.map((a) => a.slug);
        const docs = await ArticleModel.find({
          status: "published",
          slug: { $nin: heroSlugs },
        })
          .sort({ publishedAt: -1 })
          .limit(HERO_SIDE_CARD_COUNT)
          .populate("author", "name slug avatar bio authorTitle")
          .lean();
        if (docs.length === 0) return this.fallback.getHeroSideArticles();
        return docs.map((d) => mapMongoDocToArticle(d as unknown as Record<string, unknown>));
      },
      () => this.fallback.getHeroSideArticles()
    );
  }

  async getLatest(limit: number = SECTION_CAROUSEL_LIMIT): Promise<Article[]> {
    const safeLimit = Math.max(0, limit);
    return this.withDbOrFallback(
      async () => {
        const docs = await ArticleModel.find({ status: "published" })
          .populate("author", "name slug avatar bio authorTitle")
          .lean();
        if (docs.length === 0) return this.fallback.getLatest(safeLimit);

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
      () => this.fallback.getLatest(safeLimit)
    );
  }

  async getByCategory(
    slug: CategorySlug | string,
    options: CategoryQueryOptions = {}
  ): Promise<Article[]> {
    const offset = Math.max(0, options.offset ?? 0);
    const limit = options.limit !== undefined ? Math.max(0, options.limit) : undefined;
    return this.withDbOrFallback(
      async () => {
        const query = ArticleModel.find({ status: "published", category: slug })
          .sort({ publishedAt: -1 })
          .skip(offset)
          .populate("author", "name slug avatar bio authorTitle");
        if (limit !== undefined) query.limit(limit);
        const docs = await query.lean();
        return docs.map((d) => mapMongoDocToArticle(d as unknown as Record<string, unknown>));
      },
      () => this.fallback.getByCategory(slug as CategorySlug, options)
    );
  }

  async getByTag(
    tag: string,
    limit: number = SECTION_CAROUSEL_LIMIT,
    category?: CategorySlug
  ): Promise<Article[]> {
    const safeLimit = Math.max(0, limit);
    return this.withDbOrFallback(
      async () => {
        const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const filter: Record<string, unknown> = {
          status: "published",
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
      () => this.fallback.getByTag(tag, limit, category)
    );
  }

  async getBySlug(slug: string, allowDraftPreview = false): Promise<Article | null> {
    return this.withDbOrFallback(
      async () => {
        const filter: Record<string, unknown> = { slug };
        if (!allowDraftPreview) {
          filter.status = "published";
        }
        const doc = await ArticleModel.findOne(filter)
          .populate("author", "name slug avatar bio authorTitle")
          .lean();
        if (!doc) {
          return allowDraftPreview ? null : this.fallback.getBySlug(slug);
        }
        return mapMongoDocToArticle(doc as unknown as Record<string, unknown>);
      },
      () => this.fallback.getBySlug(slug)
    );
  }

  async getRelated(article: Article, limit: number = 4): Promise<Article[]> {
    const safeLimit = Math.max(0, limit);
    return this.withDbOrFallback(
      async () => {
        const docs = await ArticleModel.find({
          status: "published",
          slug: { $ne: article.slug },
        })
          .sort({ publishedAt: -1 })
          .limit(40)
          .populate("author", "name slug avatar bio authorTitle")
          .lean();

        const candidates = docs.map((d) =>
          mapMongoDocToArticle(d as unknown as Record<string, unknown>)
        );
        return rankRelatedArticles(article, candidates, safeLimit);
      },
      () => this.fallback.getRelated(article, limit)
    );
  }

  async getShows(): Promise<Show[]> {
    return this.withDbOrFallback(
      async () => {
        const docs = await ShowModel.find().sort({ order: 1 }).lean();
        if (docs.length === 0) return this.fallback.getShows();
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
      () => this.fallback.getShows()
    );
  }

  async getOriginals(limit?: number): Promise<Video[]> {
    return this.withDbOrFallback(
      async () => {
        const q = VideoModel.find().sort({ order: 1 });
        if (limit !== undefined) q.limit(Math.max(0, limit));
        const docs = await q.lean();
        if (docs.length === 0) return this.fallback.getOriginals(limit);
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
      () => this.fallback.getOriginals(limit)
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
  if (isDatabaseConfigured()) {
    try {
      await connectToDatabase();
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const recent = await ArticleModel.find({
        status: "published",
        publishedAt: { $gte: sevenDaysAgo },
      })
        .sort({ views: -1, publishedAt: -1 })
        .limit(limit)
        .populate("author", "name slug avatar bio authorTitle")
        .lean();

      if (recent.length > 0) {
        return recent.map((d) => mapMongoDocToArticle(d as unknown as Record<string, unknown>));
      }

      const topEver = await ArticleModel.find({ status: "published" })
        .sort({ views: -1, publishedAt: -1 })
        .limit(limit)
        .populate("author", "name slug avatar bio authorTitle")
        .lean();
      if (topEver.length > 0) {
        return topEver.map((d) => mapMongoDocToArticle(d as unknown as Record<string, unknown>));
      }
    } catch {
      // Fallback handled cleanly below
    }
  }
  return repo.getLatest(limit);
}

export async function getAuthorBySlugWithArticles(
  slug: string,
  repo: ArticleRepository,
  page = 1,
  limit = 12
) {
  if (isDatabaseConfigured()) {
    try {
      await connectToDatabase();
      const user = await UserModel.findOne({ slug }).lean();
      if (user) {
        const total = await ArticleModel.countDocuments({
          author: user._id,
          status: "published",
        });
        const docs = await ArticleModel.find({
          author: user._id,
          status: "published",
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
      }
    } catch {
      // Fallback cleanly to mock list
    }
  }

  const all = await repo.getLatest(200);
  const matching = all.filter(
    (a) => (a.author.slug || a.author.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")) === slug
  );
  if (matching.length === 0) return null;
  const first = matching[0].author;
  return {
    author: {
      id: first.id ?? slug,
      name: first.name,
      slug,
      avatar: first.avatar,
      bio: first.bio ?? "Staff contributor at Khabar By GenZ.",
      title: first.title ?? "Correspondent",
    },
    articles: matching.slice((page - 1) * limit, page * limit),
    total: matching.length,
  };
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
