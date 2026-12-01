import type { CategorySlug, CategoryTag } from "@/lib/categories.config";

export type ArticleStatus = "draft" | "published";

export interface ArticleAuthor {
  name: string;
  avatar: string;
}

export interface FocalPoint {
  x: number;
  y: number;
}

export interface ArticleHeroImage {
  src: string;
  alt: string;
  focalPoint: FocalPoint;
}

export interface ArticleThumbnail {
  src: string;
  alt: string;
}

export interface Article {
  id: string;
  slug: string;
  title: string;
  /** Optional single word or short phrase in `title` rendered in italic brand red inside the hero. */
  titleHighlight?: string;
  excerpt: string;
  body: string[];
  category: CategorySlug;
  /** Optional sub-topic tag validated against the article's category. */
  tag?: CategoryTag | string;
  author: ArticleAuthor;
  readTimeMinutes: number;
  publishedAt: string;
  heroImage: ArticleHeroImage;
  thumbnail: ArticleThumbnail;
  isFeatured: boolean;
  featuredOrder: number;
  status: ArticleStatus;
}
