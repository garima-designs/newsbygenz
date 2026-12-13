import type { Locale } from "@/i18n/config";
import { isArticleAvailableInLocale } from "@/i18n/localized";
import { filterArticlesByQuery, type SearchFilterOptions } from "@/features/search/search.utils";
import { HERO_FEATURED_SLOTS, HERO_SIDE_CARD_COUNT, SECTION_CAROUSEL_LIMIT } from "@/lib/constants";
import { parseArticlesData, parseShowsData, parseVideosData } from "@/lib/schemas/article.schema";
import { MongoArticleRepository } from "@/server/repositories/mongoArticles.repository";
import type { Article, CategorySlug, Show, Video } from "@/types";

export interface CategoryQueryOptions {
  limit?: number;
  offset?: number;
  locale?: Locale;
  sort?: "latest" | "popular";
}

export interface ArticleRepository {
  getHeroArticles(locale?: Locale): Promise<Article[]>;
  getHeroSideArticles(locale?: Locale): Promise<Article[]>;
  getLatest(limit?: number, locale?: Locale): Promise<Article[]>;
  getByCategory(slug: CategorySlug, options?: CategoryQueryOptions): Promise<Article[]>;
  getByTag(
    tag: string,
    limit?: number,
    category?: CategorySlug,
    locale?: Locale
  ): Promise<Article[]>;
  getBySlug(slug: string): Promise<Article | null>;
  getRelated(article: Article, limit?: number, locale?: Locale): Promise<Article[]>;
  getShows(): Promise<Show[]>;
  getOriginals(limit?: number): Promise<Video[]>;
  search(query: string, options?: SearchFilterOptions): Promise<Article[]>;
}

function compareByPublishedDesc(a: Article, b: Article): number {
  return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
}

/**
 * In-memory repository reserved exclusively for automated tests with explicit synthetic fixtures.
 * Never loaded in production runtime.
 */
export class MockArticleRepository implements ArticleRepository {
  private readonly articles: readonly Article[];
  private readonly shows: readonly Show[];
  private readonly videos: readonly Video[];

  constructor(articlesInput: unknown = [], showsInput: unknown = [], videosInput: unknown = []) {
    this.articles = parseArticlesData(articlesInput);
    this.shows = parseShowsData(showsInput);
    this.videos = parseVideosData(videosInput);
  }

  private getPublishedSorted(nowMs: number = Date.now(), locale?: Locale): Article[] {
    return this.articles
      .filter(
        (article) =>
          article.status === "published" &&
          new Date(article.publishedAt).getTime() <= nowMs &&
          (!locale || isArticleAvailableInLocale(article, locale))
      )
      .sort(compareByPublishedDesc);
  }

  async getHeroArticles(locale?: Locale): Promise<Article[]> {
    return this.getPublishedSorted(Date.now(), locale)
      .filter((article) => article.isFeatured)
      .sort((a, b) => {
        if (a.featuredOrder !== b.featuredOrder) {
          return a.featuredOrder - b.featuredOrder;
        }
        return compareByPublishedDesc(a, b);
      })
      .slice(0, HERO_FEATURED_SLOTS);
  }

  async getHeroSideArticles(locale?: Locale): Promise<Article[]> {
    const heroArticles = await this.getHeroArticles(locale);
    const heroIds = new Set(heroArticles.map((article) => article.id));

    return this.getPublishedSorted(Date.now(), locale)
      .filter((article) => !heroIds.has(article.id))
      .slice(0, HERO_SIDE_CARD_COUNT);
  }

  async getLatest(limit: number = SECTION_CAROUSEL_LIMIT, locale?: Locale): Promise<Article[]> {
    const safeLimit = Math.max(0, limit);
    return this.getPublishedSorted(Date.now(), locale)
      .sort((a, b) => {
        const aOrder = a.latestOrder ?? Number.MAX_SAFE_INTEGER;
        const bOrder = b.latestOrder ?? Number.MAX_SAFE_INTEGER;
        if (aOrder !== bOrder) {
          return aOrder - bOrder;
        }
        return compareByPublishedDesc(a, b);
      })
      .slice(0, safeLimit);
  }

  async getByCategory(slug: CategorySlug, options: CategoryQueryOptions = {}): Promise<Article[]> {
    const offset = Math.max(0, options.offset ?? 0);
    const limit = options.limit !== undefined ? Math.max(0, options.limit) : undefined;
    const filtered = this.getPublishedSorted(Date.now(), options.locale).filter(
      (article) => article.category === slug
    );
    if (options.sort === "popular") {
      filtered.sort((a, b) => (b.views ?? 0) - (a.views ?? 0) || compareByPublishedDesc(a, b));
    }

    return limit !== undefined ? filtered.slice(offset, offset + limit) : filtered.slice(offset);
  }

  async getByTag(
    tag: string,
    limit: number = SECTION_CAROUSEL_LIMIT,
    category?: CategorySlug,
    locale?: Locale
  ): Promise<Article[]> {
    const normalizedTag = tag.trim().toLowerCase();
    const safeLimit = Math.max(0, limit);

    return this.getPublishedSorted(Date.now(), locale)
      .filter((article) => {
        if (category && article.category !== category) return false;
        return article.tag?.toLowerCase() === normalizedTag;
      })
      .slice(0, safeLimit);
  }

  async getBySlug(slug: string): Promise<Article | null> {
    const match = this.getPublishedSorted().find((article) => article.slug === slug);
    return match ?? null;
  }

  async getRelated(article: Article, limit: number = 4, locale?: Locale): Promise<Article[]> {
    const safeLimit = Math.max(0, limit);
    const candidates = this.getPublishedSorted(Date.now(), locale).filter(
      (item) => item.id !== article.id
    );

    const sameCategory = candidates.filter((item) => item.category === article.category);
    const otherCategories = candidates.filter((item) => item.category !== article.category);

    return [...sameCategory, ...otherCategories].slice(0, safeLimit);
  }

  async getShows(): Promise<Show[]> {
    return [...this.shows].sort((a, b) => a.order - b.order);
  }

  async getOriginals(limit?: number): Promise<Video[]> {
    if (limit === undefined) {
      return [...this.videos];
    }
    return this.videos.slice(0, Math.max(0, limit));
  }

  async search(query: string, options: SearchFilterOptions = {}): Promise<Article[]> {
    return filterArticlesByQuery(this.getPublishedSorted(), query, options);
  }
}

export function createArticleRepository(): ArticleRepository {
  return new MongoArticleRepository();
}

export const articlesRepository: ArticleRepository = createArticleRepository();
