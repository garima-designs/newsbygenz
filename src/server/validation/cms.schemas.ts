import { z } from "zod";

export const USER_ROLES = ["super_admin", "editor", "author"] as const;
export const USER_STATUSES = ["active", "pending", "inactive"] as const;
export const ARTICLE_STATUSES = ["draft", "published", "scheduled", "archived"] as const;
export const CATEGORY_STATUSES = ["active", "inactive"] as const;
export const ENQUIRY_CATEGORIES = [
  "contribution",
  "press",
  "correction",
  "careers",
  "partnership",
  "general",
] as const;
export const ENQUIRY_STATUSES = ["new", "in_progress", "resolved"] as const;

export const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").toLowerCase(),
  password: z.string().min(6, "Password must be at least 6 characters.").max(128),
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2, "Name is required.").max(80),
  email: z.string().trim().email("Valid email required.").toLowerCase(),
  role: z.enum(USER_ROLES),
  status: z.enum(USER_STATUSES).default("active"),
  authorTitle: z.string().trim().max(80).default("Contributor"),
  bio: z.string().trim().max(500).default(""),
  avatar: z.string().trim().max(500).default("/mock/authors/aanya-sharma-192.webp"),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128).optional(),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  role: z.enum(USER_ROLES).optional(),
  status: z.enum(USER_STATUSES).optional(),
  authorTitle: z.string().trim().max(80).optional(),
  bio: z.string().trim().max(500).optional(),
  avatar: z.string().trim().max(500).optional(),
  password: z.string().min(8).max(128).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(6).max(128),
  newPassword: z.string().min(10, "New password must be at least 10 characters.").max(128),
});

export const focalPointInputSchema = z.object({
  x: z.number().min(0).max(100).default(50),
  y: z.number().min(0).max(100).default(45),
});

const articleCoreFields = {
  title: z.string().trim().min(5, "Headline must be at least 5 characters.").max(180),
  titleHi: z.string().trim().max(200).optional().or(z.literal("")),
  titleHighlight: z.string().trim().max(60).optional().or(z.literal("")),
  titleHighlightHi: z.string().trim().max(60).optional().or(z.literal("")),
  slug: z
    .string()
    .trim()
    .regex(slugPattern, "Slug must contain lowercase letters, numbers, and hyphens.")
    .max(110),
  excerpt: z.string().trim().min(10, "Excerpt is required.").max(420),
  excerptHi: z.string().trim().max(500).optional().or(z.literal("")),
  body: z.string().trim().min(10, "Article content is required."),
  category: z.string().trim().regex(slugPattern, "Select a valid category."),
  tag: z.string().trim().max(60).optional().or(z.literal("")),
  tagHi: z.string().trim().max(60).optional().or(z.literal("")),
  authorId: z.string().trim().min(1, "Author is required."),
  heroImage: z.object({
    src: z.string().trim().min(1, "Hero image URL is required."),
    alt: z.string().trim().min(3, "Alt text is required.").max(200),
    caption: z.string().trim().max(240).optional().or(z.literal("")),
    credit: z.string().trim().max(160).optional().or(z.literal("")),
    focalPoint: z
      .object({
        x: z.number().min(0).max(100),
        y: z.number().min(0).max(100),
      })
      .default({ x: 50, y: 45 }),
    blurDataURL: z.string().optional(),
  }),
  thumbnail: z
    .object({
      src: z.string().trim().min(1),
      alt: z.string().trim().min(1).max(200),
      blurDataURL: z.string().optional(),
    })
    .optional(),
  publishedAt: z.string().datetime({ offset: true }).optional().nullable(),
  scheduledAt: z.string().datetime({ offset: true }).optional().nullable(),
  latestOrder: z.number().int().min(1).max(20).optional().nullable(),
  seo: z
    .object({
      title: z.string().trim().max(120).optional().or(z.literal("")),
      description: z.string().trim().max(220).optional().or(z.literal("")),
      ogImage: z.string().trim().max(500).optional().or(z.literal("")),
    })
    .optional(),
};

export const cmsArticleInputSchema = z.object({
  ...articleCoreFields,
  keyPoints: z.array(z.string().trim().min(1).max(200)).max(6).default([]),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  status: z.enum(ARTICLE_STATUSES).default("draft"),
  isFeatured: z.boolean().default(false),
  featuredOrder: z.number().int().min(0).max(4).default(0),
});

export const cmsArticlePatchSchema = z
  .object({
    ...articleCoreFields,
    keyPoints: z.array(z.string().trim().min(1).max(200)).max(6),
    tags: z.array(z.string().trim().min(1).max(40)).max(12),
    status: z.enum(ARTICLE_STATUSES),
    isFeatured: z.boolean(),
    featuredOrder: z.number().int().min(0).max(4),
  })
  .partial();

export const bulkArticleActionSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(50),
  action: z.enum(["publish", "archive", "draft", "delete"]),
});

export const categoryInputSchema = z.object({
  slug: z.string().trim().regex(slugPattern, "Valid lowercase slug required.").max(64),
  label: z.string().trim().min(2).max(60),
  labelHi: z.string().trim().max(80).default(""),
  description: z.string().trim().min(4).max(240),
  coverImage: z
    .string()
    .trim()
    .max(500)
    .default("/mock/cards/g20-climate-compact-india-proposal-card.webp"),
  status: z.enum(CATEGORY_STATUSES).default("active"),
  order: z.number().int().min(0).default(0),
  subTags: z.array(z.string().trim().min(1).max(40)).max(24).default([]),
});

export const categoryDeleteSchema = z.object({
  reassignToSlug: z.string().trim().regex(slugPattern).optional(),
});

export const tagInputSchema = z.object({
  name: z.string().trim().min(1, "Tag name required.").max(40),
  slug: z.string().trim().regex(slugPattern, "Valid slug required.").max(48).optional(),
});

export const mergeTagsSchema = z.object({
  sourceIds: z.array(z.string().min(1)).min(1),
  targetId: z.string().min(1),
});

export const createPublicEnquirySchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  email: z.string().trim().email("Enter a valid email address.").toLowerCase(),
  subject: z.string().trim().min(4, "Subject is required.").max(140),
  message: z.string().trim().min(10, "Message must be at least 10 characters.").max(2500),
  category: z.enum(ENQUIRY_CATEGORIES).default("general"),
  website: z.string().max(100).optional(), // Honeypot trap (must stay empty)
});

export const updateEnquirySchema = z.object({
  status: z.enum(ENQUIRY_STATUSES).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export const bulkEnquiryActionSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(50),
  action: z.enum(["resolve", "in_progress", "delete"]),
});

export const updateMediaSchema = z.object({
  alt: z.string().trim().min(1).max(200),
});

export const siteSettingsSchema = z.object({
  siteName: z.string().trim().min(2).max(80),
  tagline: z.string().trim().min(4).max(160),
  contactEmail: z.string().trim().email(),
  featuredCount: z.number().int().min(1).max(6).default(4),
  defaultSeo: z.object({
    title: z.string().trim().max(120),
    description: z.string().trim().max(220),
  }),
  socialLinks: z.object({
    youtube: z.string().trim().max(300).optional().or(z.literal("")),
    instagram: z.string().trim().max(300).optional().or(z.literal("")),
    facebook: z.string().trim().max(300).optional().or(z.literal("")),
    x: z.string().trim().max(300).optional().or(z.literal("")),
    linkedin: z.string().trim().max(300).optional().or(z.literal("")),
  }),
});
