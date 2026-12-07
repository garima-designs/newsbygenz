import rawArticles from "@/data/mock/articles.json";
import rawShows from "@/data/mock/shows.json";
import rawVideos from "@/data/mock/videos.json";
import { filterArticlesByQuery, type SearchFilterOptions } from "@/features/search/search.utils";
import { HERO_FEATURED_SLOTS, HERO_SIDE_CARD_COUNT, SECTION_CAROUSEL_LIMIT } from "@/lib/constants";
import { parseArticlesData, parseShowsData, parseVideosData } from "@/lib/schemas/article.schema";
import { MongoArticleRepository } from "@/server/repositories/mongoArticles.repository";
import type { Article, CategorySlug, Show, Video } from "@/types";

export interface CategoryQueryOptions {
  limit?: number;
  offset?: number;
}

export interface ArticleRepository {
  getHeroArticles(): Promise<Article[]>;
  getHeroSideArticles(): Promise<Article[]>;
  getLatest(limit?: number): Promise<Article[]>;
  getByCategory(slug: CategorySlug, options?: CategoryQueryOptions): Promise<Article[]>;
  getByTag(tag: string, limit?: number, category?: CategorySlug): Promise<Article[]>;
  getBySlug(slug: string): Promise<Article | null>;
  getRelated(article: Article, limit?: number): Promise<Article[]>;
  getShows(): Promise<Show[]>;
  getOriginals(limit?: number): Promise<Video[]>;
  search(query: string, options?: SearchFilterOptions): Promise<Article[]>;
}

function compareByPublishedDesc(a: Article, b: Article): number {
  return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
}

export class MockArticleRepository implements ArticleRepository {
  private readonly articles: readonly Article[];
  private readonly shows: readonly Show[];
  private readonly videos: readonly Video[];

  constructor(
    articlesInput: unknown = rawArticles,
    showsInput: unknown = rawShows,
    videosInput: unknown = rawVideos
  ) {
    // Validate on instantiation so malformed JSON fails loudly in dev and tests.
    this.articles = parseArticlesData(articlesInput);
    this.shows = parseShowsData(showsInput);
    this.videos = parseVideosData(videosInput);
  }

  private getPublishedSorted(): Article[] {
    return this.articles
      .filter((article) => article.status === "published")
      .sort(compareByPublishedDesc);
  }

  async getHeroArticles(): Promise<Article[]> {
    return this.getPublishedSorted()
      .filter((article) => article.isFeatured)
      .sort((a, b) => {
        if (a.featuredOrder !== b.featuredOrder) {
          return a.featuredOrder - b.featuredOrder;
        }
        return compareByPublishedDesc(a, b);
      })
      .slice(0, HERO_FEATURED_SLOTS);
  }

  async getHeroSideArticles(): Promise<Article[]> {
    const heroArticles = await this.getHeroArticles();
    const heroIds = new Set(heroArticles.map((article) => article.id));

    return this.getPublishedSorted()
      .filter((article) => !heroIds.has(article.id))
      .slice(0, HERO_SIDE_CARD_COUNT);
  }

  async getLatest(limit: number = SECTION_CAROUSEL_LIMIT): Promise<Article[]> {
    const safeLimit = Math.max(0, limit);
    return this.getPublishedSorted()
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
    const filtered = this.getPublishedSorted().filter((article) => article.category === slug);

    return limit !== undefined ? filtered.slice(offset, offset + limit) : filtered.slice(offset);
  }

  async getByTag(
    tag: string,
    limit: number = SECTION_CAROUSEL_LIMIT,
    category?: CategorySlug
  ): Promise<Article[]> {
    const normalizedTag = tag.trim().toLowerCase();
    const safeLimit = Math.max(0, limit);

    return this.getPublishedSorted()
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

  async getRelated(article: Article, limit: number = 4): Promise<Article[]> {
    const safeLimit = Math.max(0, limit);
    const candidates = this.getPublishedSorted().filter((item) => item.id !== article.id);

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
  const mock = new MockArticleRepository();
  return new MongoArticleRepository(mock);
}

export const articlesRepository: ArticleRepository = createArticleRepository();
