import {
  computeReadTimeMinutes,
  deriveImageAltText,
  looksLikeFilenameAlt,
  slugify,
} from "@/lib/editorial";
import type { UserDto } from "@/server/auth/session";
import { ApiAuthError, canAccessArticle } from "@/server/auth/guards";
import { sanitizeArticleHtml } from "@/server/auth/security";
import { connectToDatabase } from "@/server/db/connect";
import {
  ArticleModel,
  ArticleRevisionModel,
  CategoryModel,
  SettingModel,
  TagModel,
  UserModel,
} from "@/server/models";
import { ensureSafeArticleTextIndex } from "@/server/models/Article";
import { recordAuditLog } from "@/server/services/audit.service";
import { invalidateContentTags } from "@/server/services/revalidate";
import {
  bulkArticleActionSchema,
  cmsArticleInputSchema,
  cmsArticlePatchSchema,
} from "@/server/validation/cms.schemas";
import { publishDueScheduledArticles } from "./mongoArticles.repository";

export interface AdminArticleListParams {
  tab?: "all" | "published" | "draft" | "scheduled" | "archived";
  search?: string;
  category?: string;
  authorId?: string;
  status?: string;
  sortBy?: "views" | "publishedAt" | "updatedAt";
  sortDir?: "asc" | "desc";
  page?: number;
  limit?: number;
}

export async function listAdminArticles(actor: UserDto, params: AdminArticleListParams = {}) {
  await connectToDatabase();
  await publishDueScheduledArticles();

  const baseScope: Record<string, unknown> = {};
  if (actor.role === "author") {
    baseScope.author = actor.id;
  }

  const filter: Record<string, unknown> = { ...baseScope };
  const effectiveStatus =
    params.tab && params.tab !== "all"
      ? params.tab
      : params.status && params.status !== "all"
        ? params.status
        : null;
  if (effectiveStatus) {
    filter.status = effectiveStatus;
  }
  if (params.category && params.category !== "all") {
    filter.category = params.category;
  }
  if (params.authorId && params.authorId !== "all" && actor.role !== "author") {
    filter.author = params.authorId;
  }
  if (params.search?.trim()) {
    const escaped = params.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const matchingAuthors = await UserModel.find({ name: new RegExp(escaped, "i") })
      .select("_id")
      .lean();
    const authorIds = matchingAuthors.map((a) => a._id);
    filter.$or = [
      { title: new RegExp(escaped, "i") },
      { excerpt: new RegExp(escaped, "i") },
      { slug: new RegExp(escaped, "i") },
      ...(authorIds.length > 0 ? [{ author: { $in: authorIds } }] : []),
    ];
  }

  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(50, Math.max(1, params.limit ?? 10));
  const defaultSort = effectiveStatus === "draft" ? "updatedAt" : "publishedAt";
  const sortField =
    params.sortBy === "views"
      ? "views"
      : params.sortBy === "publishedAt"
        ? "publishedAt"
        : params.sortBy === "updatedAt"
          ? "updatedAt"
          : defaultSort;
  const sortOrder = params.sortDir === "asc" ? 1 : -1;
  const sortSpec: Record<string, 1 | -1> =
    sortField === "publishedAt"
      ? { publishedAt: sortOrder, updatedAt: -1, _id: -1 }
      : { [sortField]: sortOrder, _id: -1 };

  const [docs, totalFiltered, allCount, pubCount, draftCount, schedCount, archCount, categories] =
    await Promise.all([
      ArticleModel.find(filter)
        .sort(sortSpec)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate("author", "name avatar authorTitle slug")
        .lean(),
      ArticleModel.countDocuments(filter),
      ArticleModel.countDocuments(baseScope),
      ArticleModel.countDocuments({ ...baseScope, status: "published" }),
      ArticleModel.countDocuments({ ...baseScope, status: "draft" }),
      ArticleModel.countDocuments({ ...baseScope, status: "scheduled" }),
      ArticleModel.countDocuments({ ...baseScope, status: "archived" }),
      CategoryModel.find().sort({ order: 1 }).lean(),
    ]);

  const catMap = new Map(categories.map((c) => [c.slug, c.label]));

  return {
    items: docs.map((d) => {
      const authorObj = d.author as unknown as {
        _id?: { toString(): string };
        name?: string;
        avatar?: string;
        authorTitle?: string;
      };
      return {
        id: d._id.toString(),
        title: d.title,
        slug: d.slug,
        excerpt: d.excerpt,
        category: d.category,
        categoryLabel: catMap.get(d.category) ?? d.category,
        tag: d.tag || "",
        tags: d.tags || [],
        authorId: authorObj?._id?.toString() ?? "",
        authorName: authorObj?.name || "Unknown",
        authorAvatar: authorObj?.avatar || "",
        views: d.views ?? 0,
        likes: d.likes ?? 0,
        status: d.status,
        reviewRequested: Boolean((d as unknown as { reviewRequested?: boolean }).reviewRequested),
        isFeatured: Boolean(d.isFeatured),
        featuredOrder: d.featuredOrder ?? 0,
        publishedAt: d.publishedAt ? new Date(d.publishedAt).toISOString() : null,
        scheduledAt: d.scheduledAt ? new Date(d.scheduledAt).toISOString() : null,
        updatedAt: d.updatedAt ? new Date(d.updatedAt).toISOString() : new Date().toISOString(),
        thumbnailSrc: d.thumbnail?.src || d.heroImage?.src || "",
      };
    }),
    total: totalFiltered,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(totalFiltered / limit)),
    counts: {
      all: allCount,
      published: pubCount,
      draft: draftCount,
      scheduled: schedCount,
      archived: archCount,
    },
  };
}

async function validateFeaturedSlots(
  isFeatured: boolean,
  featuredOrder: number,
  excludeArticleId?: string
): Promise<void> {
  if (!isFeatured) return;
  const settingsDoc = await SettingModel.findOne({ key: "site" }).lean();
  const maxFeatured = Number(
    (settingsDoc?.value as Record<string, unknown> | undefined)?.featuredCount ?? 4
  );

  const count = await ArticleModel.countDocuments({
    isFeatured: true,
    status: { $in: ["published", "scheduled"] },
    ...(excludeArticleId ? { _id: { $ne: excludeArticleId } } : {}),
  });

  if (count >= maxFeatured) {
    throw new Error(
      `Hero is limited to ${maxFeatured} featured stories. Unfeature an existing story before adding another.`
    );
  }
  if (featuredOrder < 1 || featuredOrder > maxFeatured) {
    throw new Error(`Featured slot order must be between 1 and ${maxFeatured}.`);
  }
}

async function syncTagsRegistry(tagNames: readonly string[]): Promise<void> {
  const now = new Date();
  for (const name of tagNames) {
    const clean = name.trim();
    if (!clean) continue;
    const tSlug = slugify(clean);
    if (!tSlug) continue;
    await TagModel.updateOne(
      { slug: tSlug },
      { $set: { name: clean, slug: tSlug, lastUsedAt: now }, $setOnInsert: { createdAt: now } },
      { upsert: true }
    );
  }
}

async function assertCategoryAndSubTag(categorySlug: string, subTag?: string): Promise<void> {
  const category = await CategoryModel.findOne({ slug: categorySlug }).lean();
  if (!category) {
    throw new Error(`Category "${categorySlug}" does not exist.`);
  }
  if (subTag?.trim() && category.subTags.length > 0) {
    const normalized = subTag.trim().toLowerCase();
    const valid = category.subTags.some((t) => t.toLowerCase() === normalized);
    if (!valid) {
      throw new Error(`Sub-tag "${subTag}" is not valid for category "${category.label}".`);
    }
  }
}

function resolveHindiTranslation(
  data: {
    titleHi?: string;
    titleHighlightHi?: string;
    excerptHi?: string;
    bodyHi?: string;
    pullQuoteHi?: string;
    translations?: {
      hi?: {
        title?: string;
        standfirst?: string;
        body?: string;
        keyPoints?: string[];
        pullQuote?: string;
        coverAlt?: string;
        coverCaption?: string;
        seoTitle?: string;
        seoDescription?: string;
        heroHighlight?: string;
        status?: "empty" | "draft" | "ready";
      };
    };
  },
  fallback?: {
    title?: string;
    standfirst?: string;
    body?: string;
    keyPoints?: string[];
    pullQuote?: string;
    coverAlt?: string;
    coverCaption?: string;
    seoTitle?: string;
    seoDescription?: string;
    heroHighlight?: string;
    status?: "empty" | "draft" | "ready";
  }
) {
  const hiIn = data.translations?.hi;
  const title = (hiIn?.title ?? data.titleHi ?? fallback?.title ?? "").trim();
  const standfirst = (hiIn?.standfirst ?? data.excerptHi ?? fallback?.standfirst ?? "").trim();
  const rawBody = hiIn?.body ?? data.bodyHi ?? fallback?.body ?? "";
  if (rawBody && /src=["']data:image\//i.test(rawBody)) {
    throw new Error(
      "Inline base64 images are not supported in Hindi body. Upload images via the editor uploader or Media Library."
    );
  }
  const body = rawBody.trim() ? sanitizeArticleHtml(rawBody) : "";
  const keyPoints = hiIn?.keyPoints ?? fallback?.keyPoints ?? [];
  const pullQuote = (hiIn?.pullQuote ?? data.pullQuoteHi ?? fallback?.pullQuote ?? "").trim();
  const rawCoverAlt = (hiIn?.coverAlt ?? fallback?.coverAlt ?? "").trim();
  const coverCaption = (hiIn?.coverCaption ?? fallback?.coverCaption ?? "").trim();
  const coverAlt =
    rawCoverAlt && !looksLikeFilenameAlt(rawCoverAlt)
      ? rawCoverAlt
      : deriveImageAltText({
          caption: coverCaption,
          headline: title || fallback?.title,
          fallback: fallback?.coverAlt || "Editorial photograph",
        });
  const seoTitle = (hiIn?.seoTitle ?? fallback?.seoTitle ?? "").trim();
  const seoDescription = (hiIn?.seoDescription ?? fallback?.seoDescription ?? "").trim();
  const heroHighlight = (
    hiIn?.heroHighlight ??
    data.titleHighlightHi ??
    fallback?.heroHighlight ??
    ""
  ).trim();

  const plainHiBody = body.replace(/<[^>]*>/g, " ").trim();
  const hasAny = Boolean(title || standfirst || plainHiBody);
  const autoStatus: "empty" | "draft" | "ready" =
    title && plainHiBody ? "ready" : hasAny ? "draft" : "empty";
  const status = hiIn?.status && hasAny ? hiIn.status : autoStatus;
  const readTimeMinutes = computeReadTimeMinutes(body, "hi");

  return {
    title,
    standfirst,
    body,
    keyPoints,
    pullQuote,
    coverAlt,
    coverCaption,
    seoTitle,
    seoDescription,
    heroHighlight,
    status,
    readTimeMinutes,
  };
}

export async function createAdminArticle(actor: UserDto, rawInput: unknown) {
  await connectToDatabase();
  await ensureSafeArticleTextIndex();
  const parsed = cmsArticleInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid article payload.");
  }

  const data = parsed.data;
  if (actor.role === "author" && (data.status === "published" || data.status === "scheduled")) {
    throw new ApiAuthError(
      "Authors submit drafts for editorial review; an editor or admin must publish.",
      403
    );
  }
  const effectiveAuthorId = actor.role === "author" ? actor.id : data.authorId;

  const existingSlug = await ArticleModel.exists({ slug: data.slug });
  if (existingSlug) {
    throw new Error(`Slug "${data.slug}" is already used by another article.`);
  }

  await assertCategoryAndSubTag(data.category, data.tag);
  await validateFeaturedSlots(data.isFeatured, data.featuredOrder);

  if (data.body && /src=["']data:image\//i.test(data.body)) {
    throw new Error(
      "Inline base64 images are not supported. Upload images via the editor uploader or Media Library."
    );
  }

  const sanitizedBody = data.body?.trim() ? sanitizeArticleHtml(data.body) : "";
  const hiBundle = resolveHindiTranslation(data);
  if (!sanitizedBody && !hiBundle.body) {
    throw new Error("Article body cannot be empty after sanitization.");
  }

  const readTimeMinutes =
    data.readTimeMinutes ||
    (sanitizedBody ? computeReadTimeMinutes(sanitizedBody, "en") : hiBundle.readTimeMinutes);
  const effectiveTitle = (data.title ?? "").trim() || hiBundle.title;
  const effectiveExcerpt = (data.excerpt ?? "").trim() || hiBundle.standfirst || effectiveTitle;
  const now = new Date();
  let effectiveStatus = data.status;
  let publishedAt: Date | null = null;
  let scheduledAt: Date | null = null;

  if (effectiveStatus === "published") {
    const picked = data.publishedAt ? new Date(data.publishedAt) : null;
    if (picked && !Number.isNaN(picked.getTime())) {
      if (picked.getTime() > now.getTime() + 60_000) {
        effectiveStatus = "scheduled";
        scheduledAt = picked;
        publishedAt = picked;
      } else {
        publishedAt = picked;
      }
    } else {
      publishedAt = now;
    }
  } else if (effectiveStatus === "scheduled") {
    scheduledAt = data.scheduledAt ? new Date(data.scheduledAt) : null;
    if (!scheduledAt || Number.isNaN(scheduledAt.getTime())) {
      throw new Error("Scheduled articles require a valid publish date and time.");
    }
    if (scheduledAt.getTime() <= now.getTime()) {
      throw new Error("Scheduled date and time must be strictly in the future (IST).");
    }
    publishedAt = scheduledAt;
  }

  const allTags = Array.from(new Set([data.tag, ...data.tags].filter(Boolean) as string[]));
  await syncTagsRegistry(allTags);

  const resolvedHeroAlt =
    data.heroImage.alt?.trim() && !looksLikeFilenameAlt(data.heroImage.alt)
      ? data.heroImage.alt.trim().slice(0, 200)
      : deriveImageAltText({
          caption: data.heroImage.caption,
          headline: effectiveTitle,
          fallback: "Editorial photograph",
        });
  const resolvedHeroImage = {
    ...data.heroImage,
    alt: resolvedHeroAlt,
    caption: data.heroImage.caption ?? "",
    credit: data.heroImage.credit ?? "",
  };
  const resolvedThumbnail = data.thumbnail
    ? {
        ...data.thumbnail,
        alt:
          data.thumbnail.alt?.trim() && !looksLikeFilenameAlt(data.thumbnail.alt)
            ? data.thumbnail.alt.trim().slice(0, 200)
            : resolvedHeroAlt,
      }
    : {
        src: resolvedHeroImage.src,
        alt: resolvedHeroAlt,
        blurDataURL: resolvedHeroImage.blurDataURL,
      };

  const created = await ArticleModel.create({
    title: effectiveTitle,
    titleHi: hiBundle.title || undefined,
    titleHighlight: data.titleHighlight || undefined,
    titleHighlightHi: hiBundle.heroHighlight || undefined,
    slug: data.slug,
    excerpt: effectiveExcerpt,
    excerptHi: hiBundle.standfirst || undefined,
    body: sanitizedBody,
    bodyHi: hiBundle.body,
    language: data.language ?? (sanitizedBody ? "en" : "hi"),
    displayMode: data.displayMode ?? "toggle",
    translations: { hi: hiBundle },
    keyPoints: data.keyPoints,
    pullQuote: data.pullQuote || "",
    pullQuoteHi: hiBundle.pullQuote || "",
    category: data.category,
    tag: data.tag || undefined,
    tagHi: data.tagHi || undefined,
    tags: allTags,
    author: effectiveAuthorId,
    coAuthors: data.coAuthorIds ?? [],
    heroImage: resolvedHeroImage,
    heroImageStyle: data.heroImageStyle ?? "photo",
    thumbnail: resolvedThumbnail,
    status: effectiveStatus,
    reviewRequested: Boolean(data.reviewRequested),
    showInHero: data.showInHero ?? true,
    allowComments: data.allowComments ?? true,
    relatedArticleIds: data.relatedArticleIds ?? [],
    publishedAt,
    scheduledAt,
    views: 0,
    isFeatured: data.isFeatured,
    featuredOrder: data.isFeatured ? data.featuredOrder : 0,
    latestOrder: data.latestOrder ?? null,
    readTimeMinutes,
    seo: {
      title: data.seo?.title || effectiveTitle,
      description: data.seo?.description || effectiveExcerpt,
      ogImage: data.seo?.ogImage || data.heroImage.src,
      canonicalUrl: data.seo?.canonicalUrl || "",
    },
  });

  await saveArticleRevisionSnapshot(
    created._id.toString(),
    {
      title: created.title,
      excerpt: created.excerpt,
      body: created.body,
      titleHi: hiBundle.title,
      excerptHi: hiBundle.standfirst,
      bodyHi: hiBundle.body,
      translationsHiJson: JSON.stringify(hiBundle),
      status: created.status,
    },
    actor,
    `Initial ${created.status}`
  );

  await recordAuditLog({
    actor,
    action:
      data.status === "published" ? "publish" : data.status === "scheduled" ? "schedule" : "create",
    targetType: "article",
    targetId: created._id.toString(),
    summary: `${data.status.toUpperCase()}: "${created.title}"`,
  });

  invalidateContentTags({ slug: created.slug, category: created.category, tags: allTags });
  return { id: created._id.toString(), slug: created.slug, status: created.status };
}

export async function updateAdminArticle(actor: UserDto, articleId: string, rawInput: unknown) {
  await connectToDatabase();
  await ensureSafeArticleTextIndex();
  const existing = await ArticleModel.findById(articleId);
  if (!existing) {
    throw new Error("Article not found.");
  }
  if (!canAccessArticle(actor, existing.author.toString())) {
    throw new Error("Forbidden: authors may only edit their own articles.");
  }

  const parsed = cmsArticlePatchSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid article update.");
  }

  const data = parsed.data;
  if (actor.role === "author" && (data.status === "published" || data.status === "scheduled")) {
    throw new ApiAuthError(
      "Authors submit drafts for editorial review; an editor or admin must publish.",
      403
    );
  }
  const previousSlug = existing.slug;
  const previousCategory = existing.category;

  if (data.slug && data.slug !== existing.slug) {
    const dup = await ArticleModel.exists({ slug: data.slug, _id: { $ne: existing._id } });
    if (dup) throw new Error(`Slug "${data.slug}" is already taken.`);
  }

  const nextCategory = data.category ?? existing.category;
  const nextSubTag = data.tag !== undefined ? data.tag : (existing.tag ?? undefined);
  await assertCategoryAndSubTag(nextCategory, nextSubTag);

  const nextFeatured = data.isFeatured ?? existing.isFeatured;
  const nextOrder = data.featuredOrder ?? existing.featuredOrder;
  await validateFeaturedSlots(nextFeatured, nextOrder, existing._id.toString());

  const prevHiRaw = (
    existing as unknown as {
      translations?: { hi?: Parameters<typeof resolveHindiTranslation>[1] };
    }
  ).translations?.hi;
  const hiBundle = resolveHindiTranslation(data, {
    title: prevHiRaw?.title || existing.titleHi || "",
    standfirst: prevHiRaw?.standfirst || existing.excerptHi || "",
    body: prevHiRaw?.body || existing.bodyHi || "",
    keyPoints: prevHiRaw?.keyPoints ?? [],
    pullQuote: prevHiRaw?.pullQuote || existing.pullQuoteHi || "",
    coverAlt: prevHiRaw?.coverAlt || "",
    coverCaption: prevHiRaw?.coverCaption || "",
    seoTitle: prevHiRaw?.seoTitle || "",
    seoDescription: prevHiRaw?.seoDescription || "",
    heroHighlight: prevHiRaw?.heroHighlight || existing.titleHighlightHi || "",
    status: prevHiRaw?.status ?? "empty",
  });

  if (data.body !== undefined) {
    if (/src=["']data:image\//i.test(data.body)) {
      throw new Error(
        "Inline base64 images are not supported. Upload images via the editor uploader or Media Library."
      );
    }
    const clean = data.body.trim() ? sanitizeArticleHtml(data.body) : "";
    if (!clean && !hiBundle.body) {
      throw new Error("Article body cannot be empty.");
    }
    existing.body = clean;
    if (data.readTimeMinutes === undefined) {
      existing.readTimeMinutes = clean
        ? computeReadTimeMinutes(clean, "en")
        : hiBundle.readTimeMinutes;
    }
  }
  if (
    data.translations?.hi !== undefined ||
    data.bodyHi !== undefined ||
    data.titleHi !== undefined ||
    data.excerptHi !== undefined ||
    data.pullQuoteHi !== undefined ||
    data.titleHighlightHi !== undefined
  ) {
    existing.bodyHi = hiBundle.body;
    existing.titleHi = hiBundle.title || undefined;
    existing.excerptHi = hiBundle.standfirst || undefined;
    existing.pullQuoteHi = hiBundle.pullQuote || "";
    existing.titleHighlightHi = hiBundle.heroHighlight || undefined;
    existing.set("translations.hi", hiBundle);
  }
  if (data.displayMode !== undefined) {
    existing.set("displayMode", data.displayMode);
  }
  if (data.language !== undefined) existing.language = data.language;
  if (data.readTimeMinutes !== undefined && data.readTimeMinutes > 0) {
    existing.readTimeMinutes = data.readTimeMinutes;
  }

  if (data.title !== undefined) existing.title = data.title;
  if (data.titleHi !== undefined) existing.titleHi = data.titleHi || undefined;
  if (data.titleHighlight !== undefined) existing.titleHighlight = data.titleHighlight || undefined;
  if (data.titleHighlightHi !== undefined)
    existing.titleHighlightHi = data.titleHighlightHi || undefined;
  if (data.slug !== undefined) existing.slug = data.slug;
  if (data.excerpt !== undefined) existing.excerpt = data.excerpt;
  if (data.excerptHi !== undefined) existing.excerptHi = data.excerptHi || undefined;
  if (data.keyPoints !== undefined) existing.keyPoints = data.keyPoints;
  if (data.pullQuote !== undefined) existing.pullQuote = data.pullQuote || "";
  if (data.pullQuoteHi !== undefined) existing.pullQuoteHi = data.pullQuoteHi || "";
  existing.category = nextCategory;
  if (data.tag !== undefined) existing.tag = data.tag || undefined;
  if (data.tagHi !== undefined) existing.tagHi = data.tagHi || undefined;
  if (data.tags !== undefined) {
    const mergedTags = Array.from(
      new Set([existing.tag, ...data.tags].filter(Boolean) as string[])
    );
    existing.tags = mergedTags;
    await syncTagsRegistry(mergedTags);
  }
  if (data.authorId && actor.role !== "author") {
    existing.author = data.authorId as unknown as typeof existing.author;
  }
  if (data.coAuthorIds !== undefined && actor.role !== "author") {
    existing.coAuthors = data.coAuthorIds as unknown as typeof existing.coAuthors;
  }
  if (data.reviewRequested !== undefined) existing.reviewRequested = data.reviewRequested;
  if (data.showInHero !== undefined) existing.showInHero = data.showInHero;
  if (data.allowComments !== undefined) existing.allowComments = data.allowComments;
  if (data.relatedArticleIds !== undefined) {
    existing.relatedArticleIds =
      data.relatedArticleIds as unknown as typeof existing.relatedArticleIds;
  }
  if (data.heroImage) {
    const headlineForAlt = data.title ?? existing.title ?? existing.titleHi ?? "";
    const resolvedHeroAlt =
      data.heroImage.alt?.trim() && !looksLikeFilenameAlt(data.heroImage.alt)
        ? data.heroImage.alt.trim().slice(0, 200)
        : deriveImageAltText({
            caption: data.heroImage.caption,
            headline: headlineForAlt,
            fallback: "Editorial photograph",
          });
    existing.heroImage = {
      ...data.heroImage,
      alt: resolvedHeroAlt,
      caption: data.heroImage.caption ?? "",
      credit: data.heroImage.credit ?? "",
    };
    if (!data.thumbnail) {
      existing.thumbnail = {
        src: data.heroImage.src,
        alt: resolvedHeroAlt,
        blurDataURL: data.heroImage.blurDataURL,
      };
    }
  }
  if (data.heroImageStyle !== undefined) {
    existing.heroImageStyle = data.heroImageStyle;
  }
  if (data.thumbnail) {
    const thumbFallbackAlt = existing.heroImage?.alt || existing.title || "Editorial photograph";
    existing.thumbnail = {
      ...data.thumbnail,
      alt:
        data.thumbnail.alt?.trim() && !looksLikeFilenameAlt(data.thumbnail.alt)
          ? data.thumbnail.alt.trim().slice(0, 200)
          : deriveImageAltText({ headline: thumbFallbackAlt }),
    };
  }

  const nextStatus = data.status ?? existing.status;
  const wasDraft = existing.status === "draft";
  const hadScheduledStatus = existing.status === "scheduled";
  const previousScheduledMs = existing.scheduledAt ? existing.scheduledAt.getTime() : 0;

  existing.status = nextStatus;
  if (nextStatus === "draft") {
    existing.publishedAt = null;
    existing.scheduledAt = null;
  } else if (nextStatus === "published") {
    const now = new Date();
    const submittedPub = data.publishedAt ? new Date(data.publishedAt) : null;
    const validSubmittedPub =
      submittedPub && !Number.isNaN(submittedPub.getTime()) ? submittedPub : null;
    const isInheritedScheduleTimestamp =
      hadScheduledStatus &&
      (!validSubmittedPub ||
        validSubmittedPub.getTime() === previousScheduledMs ||
        validSubmittedPub.getTime() > now.getTime());

    if (validSubmittedPub && !isInheritedScheduleTimestamp) {
      if (validSubmittedPub.getTime() > now.getTime() + 60_000) {
        existing.status = "scheduled";
        existing.scheduledAt = validSubmittedPub;
        existing.publishedAt = validSubmittedPub;
      } else {
        existing.publishedAt = validSubmittedPub;
        existing.scheduledAt = null;
      }
    } else if (wasDraft || hadScheduledStatus || !existing.publishedAt) {
      existing.publishedAt = now;
      existing.scheduledAt = null;
    } else {
      existing.scheduledAt = null;
    }
  } else if (data.publishedAt !== undefined) {
    existing.publishedAt = data.publishedAt ? new Date(data.publishedAt) : null;
  }
  if (
    data.scheduledAt !== undefined &&
    existing.status !== "published" &&
    existing.status !== "draft"
  ) {
    existing.scheduledAt = data.scheduledAt ? new Date(data.scheduledAt) : null;
  }
  if (existing.status === "scheduled") {
    if (!existing.scheduledAt || Number.isNaN(existing.scheduledAt.getTime())) {
      throw new Error("Scheduled articles require a scheduled date/time.");
    }
    const scheduledChanged =
      !hadScheduledStatus || existing.scheduledAt.getTime() !== previousScheduledMs;
    if (scheduledChanged && existing.scheduledAt.getTime() <= Date.now()) {
      throw new Error("Scheduled date and time must be strictly in the future (IST).");
    }
    existing.publishedAt = existing.scheduledAt;
  }

  existing.isFeatured = nextFeatured;
  existing.featuredOrder = nextFeatured ? nextOrder : 0;
  if (data.latestOrder !== undefined) existing.latestOrder = data.latestOrder ?? null;
  if (data.seo) {
    existing.seo = {
      title: data.seo.title ?? existing.seo?.title ?? "",
      description: data.seo.description ?? existing.seo?.description ?? "",
      ogImage: data.seo.ogImage ?? existing.seo?.ogImage ?? "",
      canonicalUrl: data.seo.canonicalUrl ?? existing.seo?.canonicalUrl ?? "",
    };
  }

  await existing.save();

  const savedHi = (
    existing as unknown as {
      translations?: { hi?: { title?: string; standfirst?: string; body?: string } };
    }
  ).translations?.hi;

  await saveArticleRevisionSnapshot(
    existing._id.toString(),
    {
      title: existing.title,
      excerpt: existing.excerpt,
      body: existing.body,
      titleHi: savedHi?.title || existing.titleHi || "",
      excerptHi: savedHi?.standfirst || existing.excerptHi || "",
      bodyHi: savedHi?.body || existing.bodyHi || "",
      translationsHiJson: savedHi ? JSON.stringify(savedHi) : "",
      status: existing.status,
    },
    actor,
    `Edited (${nextStatus})`
  );

  await recordAuditLog({
    actor,
    action:
      nextStatus === "published" ? "publish" : nextStatus === "archived" ? "archive" : "update",
    targetType: "article",
    targetId: existing._id.toString(),
    summary: `Updated "${existing.title}" (${nextStatus})`,
  });

  invalidateContentTags({
    slug: existing.slug,
    previousSlug,
    category: existing.category,
    previousCategory,
    tags: existing.tags,
  });

  return { id: existing._id.toString(), slug: existing.slug, status: existing.status };
}

export async function deleteAdminArticle(actor: UserDto, articleId: string) {
  await connectToDatabase();
  const existing = await ArticleModel.findById(articleId);
  if (!existing) throw new Error("Article not found.");
  if (!canAccessArticle(actor, existing.author.toString())) {
    throw new Error("Forbidden: authors may only delete their own articles.");
  }

  await ArticleModel.deleteOne({ _id: existing._id });

  await recordAuditLog({
    actor,
    action: "delete",
    targetType: "article",
    targetId: articleId,
    summary: `Deleted "${existing.title}"`,
  });
  invalidateContentTags({
    slug: existing.slug,
    category: existing.category,
    tags: existing.tags,
  });
  return { ok: true };
}

export async function bulkAdminArticles(actor: UserDto, rawInput: unknown) {
  await connectToDatabase();
  const parsed = bulkArticleActionSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid bulk payload.");
  }
  const { ids, action, category } = parsed.data;
  if (action === "changeCategory") {
    if (!category) throw new Error("Select a target category for bulk reassignment.");
    await assertCategoryAndSubTag(category);
  }
  const docs = await ArticleModel.find({ _id: { $in: ids } });
  for (const doc of docs) {
    if (!canAccessArticle(actor, doc.author.toString())) {
      throw new Error("Forbidden: you cannot modify another author's article.");
    }
  }

  const now = new Date();
  let updated = 0;
  for (const doc of docs) {
    if (action === "delete") {
      await ArticleModel.deleteOne({ _id: doc._id });
    } else if (action === "publish") {
      doc.status = "published";
      if (!doc.publishedAt) doc.publishedAt = now;
      await doc.save();
    } else if (action === "archive") {
      doc.status = "archived";
      doc.isFeatured = false;
      await doc.save();
    } else if (action === "draft") {
      doc.status = "draft";
      doc.isFeatured = false;
      await doc.save();
    } else if (action === "changeCategory" && category) {
      const prevCat = doc.category;
      doc.category = category;
      doc.tag = undefined;
      await doc.save();
      invalidateContentTags({
        slug: doc.slug,
        category,
        previousCategory: prevCat,
        tags: doc.tags,
      });
      updated++;
      continue;
    }
    invalidateContentTags({ slug: doc.slug, category: doc.category, tags: doc.tags });
    updated++;
  }

  await recordAuditLog({
    actor,
    action:
      action === "delete"
        ? "delete"
        : action === "publish"
          ? "publish"
          : action === "archive"
            ? "archive"
            : "update",
    targetType: "article",
    targetId: ids.join(","),
    summary: `Bulk ${action} on ${updated} article(s)`,
  });

  return { ok: true, count: updated };
}

export async function duplicateAdminArticle(actor: UserDto, articleId: string) {
  await connectToDatabase();
  const source = await ArticleModel.findById(articleId).lean();
  if (!source) throw new Error("Source article not found.");
  if (!canAccessArticle(actor, source.author.toString())) {
    throw new Error("Forbidden: authors may only duplicate their own articles.");
  }

  let copySlug = `${source.slug}-copy`.slice(0, 100);
  let suffix = 2;
  while (await ArticleModel.exists({ slug: copySlug })) {
    copySlug = `${source.slug}-copy-${suffix}`.slice(0, 105);
    suffix++;
  }

  const created = await ArticleModel.create({
    title: `${source.title} (Copy)`.slice(0, 180),
    titleHi: source.titleHi,
    titleHighlight: source.titleHighlight,
    titleHighlightHi: source.titleHighlightHi,
    slug: copySlug,
    excerpt: source.excerpt,
    excerptHi: source.excerptHi,
    body: source.body,
    bodyHi: source.bodyHi ?? "",
    language: source.language ?? "en",
    keyPoints: source.keyPoints ?? [],
    pullQuote: source.pullQuote ?? "",
    pullQuoteHi: source.pullQuoteHi ?? "",
    category: source.category,
    tag: source.tag,
    tagHi: source.tagHi,
    tags: source.tags ?? [],
    author: actor.role === "author" ? actor.id : source.author,
    heroImage: source.heroImage,
    heroImageStyle:
      (source as { heroImageStyle?: "photo" | "graphic" }).heroImageStyle ?? "photo",
    thumbnail: source.thumbnail,
    status: "draft",
    isFeatured: false,
    featuredOrder: 0,
    readTimeMinutes: source.readTimeMinutes ?? 4,
    seo: source.seo,
  });

  await saveArticleRevisionSnapshot(
    created._id.toString(),
    {
      title: created.title,
      excerpt: created.excerpt,
      body: created.body,
      titleHi: source.titleHi ?? "",
      excerptHi: source.excerptHi ?? "",
      bodyHi: source.bodyHi ?? "",
      status: "draft",
    },
    actor,
    `Duplicated from "${source.title}"`
  );

  await recordAuditLog({
    actor,
    action: "create",
    targetType: "article",
    targetId: created._id.toString(),
    summary: `Duplicated "${source.title}" -> "${created.title}"`,
  });

  return { id: created._id.toString(), slug: created.slug, title: created.title };
}

function isDuplicateKeyError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: number; message?: string };
  return err.code === 11000 || (typeof err.message === "string" && /\bE11000\b/i.test(err.message));
}

async function computeNextRevisionVersion(articleId: string, minFloor = 1): Promise<number> {
  const maxDoc = await ArticleRevisionModel.findOne({ articleId })
    .sort({ version: -1, createdAt: -1 })
    .select("version")
    .lean();
  const existingMax =
    typeof maxDoc?.version === "number" && Number.isFinite(maxDoc.version) ? maxDoc.version : 0;

  const updatedArticle = await ArticleModel.findByIdAndUpdate(
    articleId,
    { $inc: { revisionCounter: 1 } },
    { new: true }
  )
    .select("revisionCounter")
    .lean();

  const counterVal =
    typeof updatedArticle?.revisionCounter === "number" &&
    Number.isFinite(updatedArticle.revisionCounter)
      ? updatedArticle.revisionCounter
      : 1;

  const candidate = Math.max(Math.trunc(minFloor), existingMax + 1, Math.trunc(counterVal));
  if (candidate > counterVal) {
    await ArticleModel.findByIdAndUpdate(articleId, {
      $max: { revisionCounter: candidate },
    }).catch(() => {});
  }
  return candidate;
}

async function saveArticleRevisionSnapshot(
  articleId: string,
  snap: {
    title: string;
    excerpt: string;
    body: string;
    titleHi?: string;
    excerptHi?: string;
    bodyHi: string;
    translationsHiJson?: string;
    status: string;
  },
  actor: UserDto,
  summary: string
): Promise<void> {
  const MAX_RETRIES = 3;
  let floor = 1;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const version = await computeNextRevisionVersion(articleId, floor);
      await ArticleRevisionModel.create({
        articleId,
        version,
        title: snap.title,
        excerpt: snap.excerpt,
        body: snap.body,
        titleHi: snap.titleHi ?? "",
        excerptHi: snap.excerptHi ?? "",
        bodyHi: snap.bodyHi,
        translationsHiJson: snap.translationsHiJson ?? "",
        status: snap.status,
        savedBy: actor.id,
        savedByName: actor.name,
        summary,
      });
      return;
    } catch (error) {
      if (isDuplicateKeyError(error) && attempt < MAX_RETRIES) {
        floor += attempt + 2;
        continue;
      }
      // Revisions are strictly best-effort so saving/publishing never fails due to history writes.
      console.error(
        `[revisions] Failed to record snapshot for article ${articleId} (attempt ${attempt + 1}):`,
        error instanceof Error ? error.message : String(error)
      );
      return;
    }
  }
}

export async function listArticleRevisions(actor: UserDto, articleId: string) {
  await connectToDatabase();
  const article = await ArticleModel.findById(articleId).select("author").lean();
  if (!article) throw new Error("Article not found.");
  if (!canAccessArticle(actor, article.author.toString())) {
    throw new ApiAuthError("Forbidden: authors may only view their own article revisions.", 403);
  }
  const docs = await ArticleRevisionModel.find({ articleId })
    .sort({ version: -1, createdAt: -1 })
    .limit(25)
    .lean();
  return {
    items: docs.map((r) => ({
      id: r._id.toString(),
      version: r.version ?? null,
      title: r.title,
      excerpt: r.excerpt,
      body: r.body,
      titleHi: r.titleHi ?? "",
      excerptHi: r.excerptHi ?? "",
      bodyHi: r.bodyHi ?? "",
      translationsHiJson: r.translationsHiJson ?? "",
      status: r.status,
      savedByName: r.savedByName,
      summary: r.summary,
      createdAt: r.createdAt ? new Date(r.createdAt as string | Date).toISOString() : "",
    })),
  };
}

export async function restoreArticleRevision(
  actor: UserDto,
  articleId: string,
  revisionId: string
) {
  await connectToDatabase();
  const article = await ArticleModel.findById(articleId);
  if (!article) throw new Error("Article not found.");
  if (!canAccessArticle(actor, article.author.toString())) {
    throw new ApiAuthError("Forbidden: authors may only restore their own articles.", 403);
  }
  const rev = await ArticleRevisionModel.findOne({ _id: revisionId, articleId }).lean();
  if (!rev) throw new Error("Revision not found.");

  article.title = rev.title;
  article.excerpt = rev.excerpt;
  article.body = rev.body ? sanitizeArticleHtml(rev.body) : "";
  article.bodyHi = rev.bodyHi ? sanitizeArticleHtml(rev.bodyHi) : "";
  article.titleHi = rev.titleHi || undefined;
  article.excerptHi = rev.excerptHi || undefined;

  let parsedHi: Record<string, unknown> | null = null;
  if (rev.translationsHiJson) {
    try {
      parsedHi = JSON.parse(rev.translationsHiJson) as Record<string, unknown>;
      article.set("translations.hi", parsedHi);
    } catch {
      parsedHi = null;
    }
  }
  article.readTimeMinutes = article.body
    ? computeReadTimeMinutes(article.body, "en")
    : computeReadTimeMinutes(article.bodyHi ?? "", "hi");
  await article.save();

  await saveArticleRevisionSnapshot(
    article._id.toString(),
    {
      title: article.title,
      excerpt: article.excerpt,
      body: article.body,
      titleHi: article.titleHi ?? "",
      excerptHi: article.excerptHi ?? "",
      bodyHi: article.bodyHi ?? "",
      translationsHiJson: rev.translationsHiJson ?? "",
      status: article.status,
    },
    actor,
    `Restored revision (${new Date(rev.createdAt as string | Date).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST)`
  );

  await recordAuditLog({
    actor,
    action: "update",
    targetType: "article",
    targetId: article._id.toString(),
    summary: `Restored revision "${rev.summary}" on "${article.title}"`,
  });

  invalidateContentTags({ slug: article.slug, category: article.category, tags: article.tags });
  return {
    id: article._id.toString(),
    title: article.title,
    excerpt: article.excerpt,
    body: article.body,
    titleHi: article.titleHi ?? "",
    excerptHi: article.excerptHi ?? "",
    bodyHi: article.bodyHi ?? "",
    translationsHi: parsedHi,
  };
}
