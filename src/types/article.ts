import type { CategorySlug, CategoryTag } from "@/lib/categories.config";

export type ArticleStatus = "draft" | "published";

export interface ArticleAuthor {
  id?: string;
  name: string;
  slug?: string;
  avatar: string;
  bio?: string;
  title?: string;
  blurDataURL?: string;
}

export interface FocalPoint {
  x: number;
  y: number;
}

export interface ArticleHeroImage {
  src: string;
  alt: string;
  caption?: string;
  credit?: string;
  focalPoint: FocalPoint;
  blurDataURL?: string;
}

export interface ArticleThumbnail {
  src: string;
  alt: string;
  blurDataURL?: string;
}

export interface ArticleSeo {
  title?: string;
  description?: string;
  ogImage?: string;
  canonicalUrl?: string;
}

export interface Article {
  id: string;
  slug: string;
  title: string;
  titleHi?: string;
  /** Optional single word or short phrase in `title` rendered in italic brand red inside the hero. */
  titleHighlight?: string;
  titleHighlightHi?: string;
  excerpt: string;
  excerptHi?: string;
  body: string[];
  /** Sanitized rich HTML body from CMS (falls back to `body` paragraphs on legacy mock entries). */
  bodyHtml?: string;
  bodyHi?: string;
  language?: "en" | "hi";
  keyPoints?: string[];
  pullQuote?: string;
  pullQuoteHi?: string;
  category: CategorySlug;
  /** Optional sub-topic tag validated against the article's category. */
  tag?: CategoryTag | string;
  tagHi?: string;
  tags?: string[];
  author: ArticleAuthor;
  coAuthors?: ArticleAuthor[];
  authorHi?: string;
  readTimeMinutes: number;
  publishedAt: string;
  updatedAt?: string;
  heroImage: ArticleHeroImage;
  thumbnail: ArticleThumbnail;
  isFeatured: boolean;
  featuredOrder: number;
  showInHero?: boolean;
  allowComments?: boolean;
  reviewRequested?: boolean;
  relatedArticleIds?: string[];
  latestOrder?: number;
  status: ArticleStatus | "scheduled" | "archived";
  scheduledAt?: string;
  views?: number;
  likes?: number;
  shares?: number;
  seo?: ArticleSeo;
}
