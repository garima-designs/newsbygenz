import { z } from "zod";
import { normalizeYouTubeVideoInput } from "@/lib/youtube";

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
  nameHi: z.string().trim().max(100).optional().default(""),
  slug: z.string().trim().regex(slugPattern).max(80).optional(),
  email: z.string().trim().email("Valid email required.").toLowerCase(),
  publicEmail: z
    .string()
    .trim()
    .email("Valid public contact email required.")
    .toLowerCase()
    .optional()
    .or(z.literal("")),
  role: z.enum(USER_ROLES),
  status: z.enum(USER_STATUSES).default("active"),
  authorTitle: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : "Correspondent")),
  authorTitleHi: z.string().trim().max(100).optional().default(""),
  bio: z.string().trim().max(2000).default(""),
  bioHi: z.string().trim().max(3000).optional().default(""),
  avatar: z.string().trim().max(500).default(""),
  socials: z
    .object({
      x: z.string().trim().max(300).optional().or(z.literal("")),
      instagram: z.string().trim().max(300).optional().or(z.literal("")),
      linkedin: z.string().trim().max(300).optional().or(z.literal("")),
      facebook: z.string().trim().max(300).optional().or(z.literal("")),
    })
    .optional(),
  mustChangePassword: z.boolean().optional(),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128).optional(),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  nameHi: z.string().trim().max(100).optional(),
  slug: z.string().trim().regex(slugPattern).max(80).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  publicEmail: z
    .string()
    .trim()
    .email("Valid public contact email required.")
    .toLowerCase()
    .optional()
    .or(z.literal("")),
  role: z.enum(USER_ROLES).optional(),
  status: z.enum(USER_STATUSES).optional(),
  authorTitle: z.string().trim().max(80).optional(),
  authorTitleHi: z.string().trim().max(100).optional(),
  bio: z.string().trim().max(2000).optional(),
  bioHi: z.string().trim().max(3000).optional(),
  avatar: z.string().trim().max(500).optional(),
  socials: z
    .object({
      x: z.string().trim().max(300).optional().or(z.literal("")),
      instagram: z.string().trim().max(300).optional().or(z.literal("")),
      linkedin: z.string().trim().max(300).optional().or(z.literal("")),
      facebook: z.string().trim().max(300).optional().or(z.literal("")),
    })
    .optional(),
  mustChangePassword: z.boolean().optional(),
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

const languageTranslationSchema = z.object({
  title: z.string().trim().max(240).optional().or(z.literal("")),
  standfirst: z.string().trim().max(1200).optional().or(z.literal("")),
  body: z.string().optional().or(z.literal("")),
  keyPoints: z.array(z.string().trim().min(1).max(240)).max(8).default([]).optional(),
  pullQuote: z.string().trim().max(400).optional().or(z.literal("")),
  coverAlt: z.string().trim().max(240).optional().or(z.literal("")),
  coverCaption: z.string().trim().max(320).optional().or(z.literal("")),
  seoTitle: z.string().trim().max(180).optional().or(z.literal("")),
  seoDescription: z.string().trim().max(360).optional().or(z.literal("")),
  seoOgTitle: z.string().trim().max(180).optional().or(z.literal("")),
  seoOgDescription: z.string().trim().max(360).optional().or(z.literal("")),
  focusKeyword: z.string().trim().max(120).optional().or(z.literal("")),
  keywords: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
  heroHighlight: z.string().trim().max(80).optional().or(z.literal("")),
  status: z.enum(["empty", "draft", "ready"]).default("empty").optional(),
  source: z.enum(["manual", "auto"]).optional(),
  edited: z.boolean().optional(),
  reviewed: z.boolean().optional(),
});

const articleCoreFields = {
  title: z.string().trim().max(220).optional().or(z.literal("")),
  titleHi: z.string().trim().max(240).optional().or(z.literal("")),
  titleHighlight: z.string().trim().max(80).optional().or(z.literal("")),
  titleHighlightHi: z.string().trim().max(80).optional().or(z.literal("")),
  slug: z
    .string()
    .trim()
    .regex(slugPattern, "Slug must contain lowercase letters, numbers, and hyphens.")
    .max(110)
    .optional()
    .or(z.literal("")),
  excerpt: z.string().trim().max(1000).optional().or(z.literal("")),
  excerptHi: z.string().trim().max(1200).optional().or(z.literal("")),
  body: z.string().optional().or(z.literal("")),
  bodyHi: z.string().optional().or(z.literal("")),
  language: z.enum(["en", "hi"]).default("en"),
  displayMode: z.enum(["toggle", "stacked"]).default("toggle").optional(),
  autoTranslate: z.boolean().nullable().optional(),
  isAutosave: z.boolean().optional(),
  translations: z
    .object({
      en: languageTranslationSchema.optional(),
      hi: languageTranslationSchema.optional(),
    })
    .optional(),
  readTimeMinutes: z.number().int().min(1).max(600).optional(),
  category: z.string().trim().regex(slugPattern, "Select a valid category."),
  tag: z.string().trim().max(60).optional().or(z.literal("")),
  tagHi: z.string().trim().max(60).optional().or(z.literal("")),
  authorId: z.string().trim().min(1, "Author is required."),
  coAuthorIds: z.array(z.string().trim().min(1)).max(5).default([]).optional(),
  reviewRequested: z.boolean().default(false).optional(),
  showInHero: z.boolean().default(true).optional(),
  allowComments: z.boolean().default(true).optional(),
  relatedArticleIds: z.array(z.string().trim().min(1)).max(8).default([]).optional(),
  heroImage: z.object({
    src: z.string().trim().optional().default(""),
    alt: z.string().trim().max(200).optional().default(""),
    caption: z.string().trim().max(240).optional().or(z.literal("")),
    credit: z.string().trim().max(160).optional().or(z.literal("")),
    focalPoint: z
      .object({
        x: z.number().min(0).max(100),
        y: z.number().min(0).max(100),
      })
      .default({ x: 64, y: 42 }),
    blurDataURL: z.string().optional(),
  }),
  heroImageStyle: z.enum(["photo", "graphic"]).default("photo").optional(),
  thumbnail: z
    .object({
      src: z.string().trim().min(1),
      alt: z.string().trim().max(200).optional().default(""),
      blurDataURL: z.string().optional(),
    })
    .optional(),
  publishedAt: z.string().datetime({ offset: true }).optional().nullable(),
  scheduledAt: z.string().datetime({ offset: true }).optional().nullable(),
  latestOrder: z.number().int().min(1).max(20).optional().nullable(),
  seo: z
    .object({
      title: z.string().trim().max(160).optional().or(z.literal("")),
      description: z.string().trim().max(320).optional().or(z.literal("")),
      ogTitle: z.string().trim().max(160).optional().or(z.literal("")),
      ogDescription: z.string().trim().max(320).optional().or(z.literal("")),
      ogImage: z.string().trim().max(500).optional().or(z.literal("")),
      focusKeyword: z.string().trim().max(120).optional().or(z.literal("")),
      keywords: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
      canonicalUrl: z.string().trim().max(500).optional().or(z.literal("")),
    })
    .optional(),
};

export const cmsArticleInputSchema = z
  .object({
    ...articleCoreFields,
    keyPoints: z.array(z.string().trim().min(1).max(240)).max(8).default([]),
    pullQuote: z.string().trim().max(320).optional().or(z.literal("")),
    pullQuoteHi: z.string().trim().max(360).optional().or(z.literal("")),
    tags: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
    status: z.enum(ARTICLE_STATUSES).default("draft"),
    isFeatured: z.boolean().default(false),
    featuredOrder: z.number().int().min(0).max(6).default(0),
  })
  .superRefine((data, ctx) => {
    const enTitle = (data.title ?? "").trim();
    const enBody = (data.body ?? "").replace(/<[^>]*>/g, " ").trim();
    const hasEn = enTitle.length >= 5 && enBody.length >= 5;

    const hiTitle = (data.translations?.hi?.title ?? data.titleHi ?? "").trim();
    const hiBody = (data.translations?.hi?.body ?? data.bodyHi ?? "")
      .replace(/<[^>]*>/g, " ")
      .trim();
    const hasHi = hiTitle.length >= 3 && hiBody.length >= 5;

    if (!hasEn && !hasHi) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["title"],
        message: "Provide headline and body in English, Hindi, or both languages before saving.",
      });
    }
    if (
      (data.status === "published" || data.status === "scheduled") &&
      !(data.heroImage?.src ?? "").trim()
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["heroImage", "src"],
        message: "Hero image URL is required before publishing or scheduling.",
      });
    }
  });

export const cmsArticlePatchSchema = z
  .object({
    title: articleCoreFields.title,
    titleHi: articleCoreFields.titleHi,
    titleHighlight: articleCoreFields.titleHighlight,
    titleHighlightHi: articleCoreFields.titleHighlightHi,
    slug: articleCoreFields.slug,
    excerpt: articleCoreFields.excerpt,
    excerptHi: articleCoreFields.excerptHi,
    body: articleCoreFields.body,
    bodyHi: articleCoreFields.bodyHi,
    language: z.enum(["en", "hi"]),
    displayMode: z.enum(["toggle", "stacked"]),
    autoTranslate: z.boolean().nullable().optional(),
    isAutosave: z.boolean().optional(),
    translations: articleCoreFields.translations,
    readTimeMinutes: articleCoreFields.readTimeMinutes,
    category: articleCoreFields.category,
    tag: articleCoreFields.tag,
    tagHi: articleCoreFields.tagHi,
    authorId: articleCoreFields.authorId,
    coAuthorIds: articleCoreFields.coAuthorIds,
    reviewRequested: articleCoreFields.reviewRequested,
    showInHero: articleCoreFields.showInHero,
    allowComments: articleCoreFields.allowComments,
    relatedArticleIds: articleCoreFields.relatedArticleIds,
    heroImage: articleCoreFields.heroImage,
    heroImageStyle: articleCoreFields.heroImageStyle,
    thumbnail: articleCoreFields.thumbnail,
    publishedAt: articleCoreFields.publishedAt,
    scheduledAt: articleCoreFields.scheduledAt,
    latestOrder: articleCoreFields.latestOrder,
    seo: articleCoreFields.seo,
    keyPoints: z.array(z.string().trim().min(1).max(200)).max(6),
    pullQuote: z.string().trim().max(320).optional().or(z.literal("")),
    pullQuoteHi: z.string().trim().max(360).optional().or(z.literal("")),
    tags: z.array(z.string().trim().min(1).max(40)).max(12),
    status: z.enum(ARTICLE_STATUSES),
    isFeatured: z.boolean(),
    featuredOrder: z.number().int().min(0).max(6),
  })
  .partial();

export const homepageSettingsSchema = z.object({
  heroMode: z.enum(["auto", "manual"]).default("auto"),
  heroSlideCount: z.number().int().min(1).max(6).default(4),
  heroAutoplay: z.boolean().default(true),
  heroIntervalMs: z.number().int().min(2000).max(15000).default(6000),
  pinnedArticleIds: z.array(z.string().trim().min(1)).max(6).default([]),
  trendingMode: z.enum(["auto", "manual"]).default("auto"),
  manualTrendingIds: z.array(z.string().trim().min(1)).max(8).default([]),
  breakingTicker: z
    .object({
      enabled: z.boolean().default(false),
      text: z.string().trim().max(180).default(""),
      textHi: z.string().trim().max(220).default(""),
      href: z.string().trim().max(300).default(""),
      expiresAt: z.string().datetime({ offset: true }).optional().nullable().or(z.literal("")),
    })
    .default({
      enabled: false,
      text: "",
      textHi: "",
      href: "",
      expiresAt: "",
    }),
  sections: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(48),
        visible: z.boolean().default(true),
        order: z.number().int().min(0).max(30),
      })
    )
    .max(20)
    .default([]),
});

export const bulkArticleActionSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(50),
  action: z.enum(["publish", "archive", "draft", "delete", "changeCategory"]),
  category: z.string().trim().regex(slugPattern).optional(),
});

export const categoryInputSchema = z.object({
  slug: z.string().trim().regex(slugPattern, "Valid lowercase slug required.").max(64),
  label: z.string().trim().min(2).max(60),
  labelHi: z.string().trim().max(80).default(""),
  description: z.string().trim().min(4).max(240),
  descriptionHi: z.string().trim().max(320).optional().default(""),
  coverImage: z.string().trim().max(500).default("/brand/logo-app-icon.png"),
  color: z.string().trim().max(40).default("brand-blue"),
  showInNav: z.boolean().default(true),
  showOnHomepage: z.boolean().default(true),
  legacySlugs: z.array(z.string().trim().regex(slugPattern).max(64)).max(24).default([]),
  status: z.enum(CATEGORY_STATUSES).default("active"),
  order: z.number().int().min(0).default(0),
  subTags: z.array(z.string().trim().min(1).max(40)).max(24).default([]),
});

export const reorderCategoriesSchema = z.object({
  orderedIds: z.array(z.string().trim().min(1)).min(1),
});

export const showInputSchema = z.object({
  slug: z.string().trim().regex(slugPattern, "Valid lowercase slug required.").max(80),
  title: z.string().trim().min(2).max(120),
  titleHi: z.string().trim().max(140).optional().or(z.literal("")),
  coverImage: z.string().trim().max(500).optional().default(""),
  gradient: z
    .enum([
      "show-gradient-purple",
      "show-gradient-crimson",
      "show-gradient-amber",
      "show-gradient-sunset",
      "show-gradient-violet",
    ])
    .default("show-gradient-purple"),
  order: z.number().int().min(1).max(50).default(1),
  link: z.string().trim().max(500).optional().default(""),
  published: z.boolean().default(true),
  showOnHomepage: z.boolean().default(true),
  isSample: z.boolean().optional(),
});

export const videoInputSchema = z
  .object({
    slug: z.string().trim().regex(slugPattern, "Valid lowercase slug required.").max(80),
    title: z.string().trim().min(2).max(140),
    titleHi: z.string().trim().max(160).optional().or(z.literal("")),
    tag: z.string().trim().min(1).max(60).default("Originals"),
    tagHi: z.string().trim().max(60).optional().or(z.literal("")),
    thumbnail: z.string().trim().max(500).optional().default(""),
    youtubeUrl: z.string().trim().min(5, "Valid YouTube URL or video ID required.").max(300),
    durationLabel: z.string().trim().max(24).optional().or(z.literal("")),
    order: z.number().int().min(0).max(50).default(0),
    published: z.boolean().default(true),
    showOnHomepage: z.boolean().default(true),
    isSample: z.boolean().optional(),
  })
  .transform((data, ctx) => {
    const yt = normalizeYouTubeVideoInput(data.youtubeUrl);
    if (!yt.videoId && !/^https?:\/\//i.test(data.youtubeUrl)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["youtubeUrl"],
        message: "Valid YouTube URL or 11-character video ID required.",
      });
      return z.NEVER;
    }

    const resolvedThumb = data.thumbnail.trim() || yt.thumbnailUrl;
    if (!resolvedThumb) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["thumbnail"],
        message: "Provide a thumbnail URL or a valid YouTube video URL/ID.",
      });
      return z.NEVER;
    }

    return {
      ...data,
      youtubeUrl: yt.url,
      thumbnail: resolvedThumb,
    };
  });

export const categoryDeleteSchema = z.object({
  reassignToSlug: z.string().trim().regex(slugPattern).optional(),
});

export const tagInputSchema = z.object({
  name: z.string().trim().min(1, "Tag name required.").max(40),
  nameHi: z.string().trim().max(60).optional().default(""),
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
  logoLightUrl: z.string().trim().max(300).optional().default("/brand/khabar-by-genz-logo.png"),
  logoDarkUrl: z.string().trim().max(300).optional().default("/brand/khabar-by-genz-logo.png"),
  faviconUrl: z.string().trim().max(300).optional().default("/brand/logo-app-icon.png"),
  subscribeText: z.string().trim().max(40).optional().default("Subscribe now"),
  subscribeUrl: z.string().trim().max(300).optional().default("/contact"),
  defaultWeatherCity: z.string().trim().max(80).optional().default("Mohali"),
  defaultWeatherLat: z.number().min(-90).max(90).optional().default(30.7046),
  defaultWeatherLon: z.number().min(-180).max(180).optional().default(76.7179),
  defaultLanguage: z.enum(["en", "hi"]).optional().default("en"),
  analyticsId: z.string().trim().max(80).optional().default(""),
  maintenanceMode: z.boolean().optional().default(false),
  announcementBanner: z
    .object({
      enabled: z.boolean().default(false),
      text: z.string().trim().max(200).default(""),
      href: z.string().trim().max(300).default(""),
    })
    .optional()
    .default({ enabled: false, text: "", href: "" }),
  navItems: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(40),
        href: z.string().trim().min(1).max(200),
        visible: z.boolean().default(true),
      })
    )
    .max(15)
    .optional()
    .default([]),
  footerLinks: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(40),
        href: z.string().trim().min(1).max(200),
      })
    )
    .max(15)
    .optional()
    .default([]),
  defaultSeo: z.object({
    title: z.string().trim().max(120),
    description: z.string().trim().max(220),
    ogImage: z.string().trim().max(300).optional().default(""),
  }),
  socialLinks: z.object({
    youtube: z.string().trim().max(300).optional().or(z.literal("")),
    instagram: z.string().trim().max(300).optional().or(z.literal("")),
    facebook: z.string().trim().max(300).optional().or(z.literal("")),
    x: z.string().trim().max(300).optional().or(z.literal("")),
    linkedin: z.string().trim().max(300).optional().or(z.literal("")),
  }),
  translation: z
    .object({
      enabled: z.boolean().default(true),
      monthlyCharBudget: z.number().int().min(10_000).max(50_000_000).default(2_000_000),
      indexAutoTranslated: z.boolean().default(false),
      glossary: z.array(z.string().trim().min(1).max(80)).max(200).default([]),
    })
    .optional(),
});
