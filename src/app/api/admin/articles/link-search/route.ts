import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { extractArticleSlugFromUrl } from "@/lib/editorialLinks";
import { ApiAuthError, requireSession } from "@/server/auth/guards";
import { connectToDatabase } from "@/server/db/connect";
import { ArticleModel } from "@/server/models";

const LINK_SEARCH_PROJECTION = {
  _id: 1,
  slug: 1,
  title: 1,
  titleHi: 1,
  category: 1,
  tags: 1,
  publishedAt: 1,
  status: 1,
  "thumbnail.src": 1,
  "heroImage.src": 1,
  "translations.hi.title": 1,
  "translations.hi.status": 1,
  hasEnBody: {
    $gt: [{ $strLenCP: { $ifNull: ["$body", ""] } }, 0],
  },
  hasHiBody: {
    $or: [
      { $gt: [{ $strLenCP: { $ifNull: ["$translations.hi.body", ""] } }, 0] },
      { $gt: [{ $strLenCP: { $ifNull: ["$bodyHi", ""] } }, 0] },
    ],
  },
} as const;

interface RawLinkCandidate {
  _id: mongoose.Types.ObjectId;
  slug: string;
  title?: string;
  titleHi?: string;
  category: string;
  tags?: string[];
  publishedAt?: Date | string | null;
  status: string;
  thumbnail?: { src?: string };
  heroImage?: { src?: string };
  translations?: {
    hi?: {
      title?: string;
      status?: string;
    };
  };
  hasEnBody?: boolean;
  hasHiBody?: boolean;
}

function serializeCandidate(doc: RawLinkCandidate) {
  const titleHi = String(doc.translations?.hi?.title || doc.titleHi || "").trim();
  const titleEn = String(doc.title || "").trim();
  return {
    id: doc._id.toString(),
    slug: doc.slug,
    title: titleEn || titleHi || doc.slug,
    titleHi: titleHi || "",
    hasEn: Boolean(titleEn && doc.hasEnBody !== false),
    hasHi: Boolean(titleHi && doc.hasHiBody),
    category: doc.category,
    publishedAt: doc.publishedAt ? new Date(doc.publishedAt).toISOString() : null,
    thumbnailSrc: doc.thumbnail?.src || doc.heroImage?.src || "",
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Server-side bounded search and suggestion endpoint for the editor's
 * Internal Article Picker and optional Internal Links panel.
 * Strictly returns ONLY publicly accessible published articles (publishedAt <= now).
 */
export async function GET(request: Request) {
  try {
    await requireSession();
    await connectToDatabase();

    const url = new URL(request.url);
    const suggest = url.searchParams.get("suggest") === "1";
    const excludeId = (url.searchParams.get("excludeId") || "").trim();
    const excludeIdsRaw = (url.searchParams.get("excludeIds") || "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => mongoose.isValidObjectId(s));
    const excludeSlugsRaw = (url.searchParams.get("excludeSlugs") || "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const excludedObjectIds: mongoose.Types.ObjectId[] = [];
    if (excludeId && mongoose.isValidObjectId(excludeId)) {
      excludedObjectIds.push(new mongoose.Types.ObjectId(excludeId));
    }
    for (const id of excludeIdsRaw) {
      excludedObjectIds.push(new mongoose.Types.ObjectId(id));
    }

    const baseFilter: Record<string, unknown> = {
      status: "published",
      publishedAt: { $lte: new Date() },
    };
    if (excludedObjectIds.length > 0) {
      baseFilter._id = { $nin: excludedObjectIds };
    }
    if (excludeSlugsRaw.length > 0) {
      baseFilter.slug = { $nin: excludeSlugsRaw };
    }

    if (suggest) {
      const category = (url.searchParams.get("category") || "").trim().toLowerCase();
      const tags = (url.searchParams.get("tags") || "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 8);
      const limit = Math.min(
        8,
        Math.max(1, Number.parseInt(url.searchParams.get("limit") || "6", 10) || 6)
      );

      const orClauses: Record<string, unknown>[] = [];
      if (tags.length > 0) orClauses.push({ tags: { $in: tags } });
      if (category) orClauses.push({ category });

      const queryFilter = orClauses.length > 0 ? { ...baseFilter, $or: orClauses } : baseFilter;

      const docs = (await ArticleModel.find(queryFilter, LINK_SEARCH_PROJECTION)
        .sort({ publishedAt: -1, _id: -1 })
        .limit(limit * 2)
        .lean()) as unknown as RawLinkCandidate[];

      // Rank tag + category overlap first while keeping recency tie-break
      const tagSet = new Set(tags.map((t) => t.toLowerCase()));
      const ranked = docs
        .map((doc) => {
          let score = 0;
          if (category && doc.category === category) score += 2;
          for (const t of doc.tags ?? []) {
            if (tagSet.has(t.toLowerCase())) score += 3;
          }
          return { doc, score };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map((entry) => serializeCandidate(entry.doc));

      return NextResponse.json({ items: ranked, total: ranked.length });
    }

    const q = (url.searchParams.get("q") || "").trim();
    const category = (url.searchParams.get("category") || "").trim().toLowerCase();
    const page = Math.max(1, Number.parseInt(url.searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(
      20,
      Math.max(1, Number.parseInt(url.searchParams.get("limit") || "8", 10) || 8)
    );

    const filter: Record<string, unknown> = { ...baseFilter };
    if (category && category !== "all") {
      filter.category = category;
    }

    if (q) {
      const maybeSlug = extractArticleSlugFromUrl(q);
      const rx = new RegExp(escapeRegex(q), "i");
      const orClauses: Record<string, unknown>[] = [
        { title: rx },
        { "translations.hi.title": rx },
        { titleHi: rx },
        { slug: rx },
        { category: rx },
      ];
      if (maybeSlug) {
        orClauses.unshift({ slug: maybeSlug });
      }
      filter.$or = orClauses;
    }

    const skip = (page - 1) * limit;
    const [total, docs] = await Promise.all([
      ArticleModel.countDocuments(filter),
      ArticleModel.find(filter, LINK_SEARCH_PROJECTION)
        .sort({ publishedAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean() as unknown as Promise<RawLinkCandidate[]>,
    ]);

    return NextResponse.json({
      items: docs.map(serializeCandidate),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (error) {
    if (error instanceof ApiAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[link-search] Failed searching articles:", error);
    return NextResponse.json({ error: "Failed to search articles." }, { status: 500 });
  }
}
