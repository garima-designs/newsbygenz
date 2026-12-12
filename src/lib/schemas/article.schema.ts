import { z } from "zod";
import { getTagsForCategory, isValidTagForCategory } from "@/lib/categories.config";
import type { Article, Show, Video } from "@/types";

export const categorySlugSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const articleStatusSchema = z.enum(["draft", "published"]);

export const focalPointSchema = z.object({
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
});

export const articleSchema: z.ZodType<Article> = z
  .object({
    id: z.string().min(1),
    slug: z.string().min(1),
    title: z.string(),
    titleHi: z.string().min(1).optional(),
    titleHighlight: z.string().min(1).optional(),
    titleHighlightHi: z.string().min(1).optional(),
    excerpt: z.string(),
    excerptHi: z.string().min(1).optional(),
    body: z.array(z.string()),
    bodyHi: z.string().optional(),
    translations: z
      .object({
        hi: z
          .object({
            title: z.string().optional(),
            standfirst: z.string().optional(),
            body: z.string().optional(),
          })
          .optional(),
      })
      .optional(),
    category: categorySlugSchema,
    tag: z.string().min(1).optional(),
    tagHi: z.string().min(1).optional(),
    author: z.object({
      name: z.string().min(1),
      avatar: z.string().min(1),
      blurDataURL: z.string().min(1).optional(),
    }),
    authorHi: z.string().min(1).optional(),
    readTimeMinutes: z.number().int().positive(),
    publishedAt: z.string().datetime({ offset: true }),
    heroImage: z.object({
      src: z.string().min(1),
      alt: z.string().min(1),
      focalPoint: focalPointSchema,
      blurDataURL: z.string().min(1).optional(),
    }),
    thumbnail: z.object({
      src: z.string().min(1),
      alt: z.string().min(1),
      blurDataURL: z.string().min(1).optional(),
    }),
    isFeatured: z.boolean(),
    featuredOrder: z.number().int().min(0),
    latestOrder: z.number().int().min(1).optional(),
    status: articleStatusSchema,
  })
  .superRefine((article, ctx) => {
    const hasEn = article.title.trim().length > 0 && article.body.some((p) => p.trim().length > 0);
    const hiTitle = (article.translations?.hi?.title ?? article.titleHi ?? "").trim();
    const hiBody = (article.translations?.hi?.body ?? article.bodyHi ?? "").trim();
    const hasHi = hiTitle.length > 0 && hiBody.length > 0;
    if (!hasEn && !hasHi) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["title"],
        message: "Article must provide non-empty title and body in English or Hindi.",
      });
    }
    if (
      article.tag !== undefined &&
      getTagsForCategory(article.category).length > 0 &&
      !isValidTagForCategory(article.category, article.tag)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["tag"],
        message: `Tag "${article.tag}" is not valid for category "${article.category}".`,
      });
    }
  });

export const articlesCollectionSchema = z.array(articleSchema);

export const showGradientTokenSchema = z.enum([
  "show-gradient-purple",
  "show-gradient-crimson",
  "show-gradient-amber",
  "show-gradient-sunset",
  "show-gradient-violet",
]);

export const showSchema: z.ZodType<Show> = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  titleHi: z.string().min(1).optional(),
  coverImage: z.string().min(1),
  blurDataURL: z.string().min(1).optional(),
  gradient: showGradientTokenSchema,
  order: z.number().int().min(1),
});

export const showsCollectionSchema = z.array(showSchema);

export const videoSchema: z.ZodType<Video> = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  titleHi: z.string().min(1).optional(),
  tag: z.string().min(1),
  tagHi: z.string().min(1).optional(),
  thumbnail: z.string().min(1),
  blurDataURL: z.string().min(1).optional(),
  youtubeUrl: z.string().url(),
  durationLabel: z.string().min(1).optional(),
});

export const videosCollectionSchema = z.array(videoSchema);

/**
 * Validates raw mock/CMS article payloads at load time so invalid content
 * fails loudly during development and tests.
 */
export function parseArticlesData(raw: unknown): Article[] {
  return articlesCollectionSchema.parse(raw);
}

/**
 * Validates raw mock/CMS show payloads at load time.
 */
export function parseShowsData(raw: unknown): Show[] {
  return showsCollectionSchema.parse(raw);
}

/**
 * Validates raw mock/CMS Originals video payloads at load time.
 */
export function parseVideosData(raw: unknown): Video[] {
  return videosCollectionSchema.parse(raw);
}
