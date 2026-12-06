import type { CategorySlug, CategoryTag } from "@/lib/categories.config";

export type ArticleStatus = "draft" | "published";

export interface ArticleAuthor {
  name: string;
  avatar: string;
  blurDataURL?: string;
}

export interface FocalPoint {
  x: number;
  y: number;
}

export interface ArticleHeroImage {
  src: string;
  alt: string;
  focalPoint: FocalPoint;
  blurDataURL?: string;
}

export interface ArticleThumbnail {
  src: string;
  alt: string;
  blurDataURL?: string;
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
  category: CategorySlug;
  /** Optional sub-topic tag validated against the article's category. */
  tag?: CategoryTag | string;
  tagHi?: string;
  author: ArticleAuthor;
  authorHi?: string;
  readTimeMinutes: number;
  publishedAt: string;
  heroImage: ArticleHeroImage;
  thumbnail: ArticleThumbnail;
  isFeatured: boolean;
  featuredOrder: number;
  latestOrder?: number;
  status: ArticleStatus;
}
