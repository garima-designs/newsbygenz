import { NextResponse } from "next/server";
import { resolveLocale } from "@/i18n/config";
import { extractClientIp, rateLimiter } from "@/server/auth/rateLimit";
import {
  getPublishedArchiveArticles,
  getPublishedArticlesByIdsOrSlugs,
  publishDueScheduledArticles,
} from "@/server/repositories/mongoArticles.repository";
import { articlesRepository } from "@/services/articles.repository";
import type { CategorySlug } from "@/types";

const PUBLIC_CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
};

export async function GET(request: Request) {
  const ip = extractClientIp(request.headers);
  const rate = await rateLimiter.consume(`pub-articles:${ip}`, 120, 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  const { searchParams } = new URL(request.url);
  const idsParam = searchParams.get("ids");
  const category = searchParams.get("category") as CategorySlug | null;
  const tag = searchParams.get("tag");
  const authorSlug = searchParams.get("author");
  const sort = searchParams.get("sort") === "popular" ? "popular" : "latest";
  const q = searchParams.get("q");
  const rawLang = searchParams.get("lang") ?? searchParams.get("locale");
  const locale = rawLang ? resolveLocale(rawLang) : undefined;
  const limit = Math.min(
    50,
    Math.max(1, Number.parseInt(searchParams.get("limit") || "12", 10) || 12)
  );
  const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
  const offset = (page - 1) * limit;

  // In production when CRON_SECRET is configured, the 5-minute background cron handles scheduled publishing
  // so public reader API requests never block on a write scan.
  if (process.env.NODE_ENV !== "production" || !process.env.CRON_SECRET?.trim()) {
    await publishDueScheduledArticles().catch(() => 0);
  }

  if (idsParam?.trim()) {
    const ids = idsParam
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const items = await getPublishedArticlesByIdsOrSlugs(ids, locale);
    return NextResponse.json(
      {
        items,
        total: items.length,
        hasMore: false,
        page: 1,
        limit: items.length,
      },
      { headers: PUBLIC_CACHE_HEADERS }
    );
  }

  if (q?.trim()) {
    const all = await articlesRepository.search(q.trim(), { locale });
    const items = all.slice(offset, offset + limit);
    return NextResponse.json(
      {
        items,
        total: all.length,
        hasMore: offset + items.length < all.length,
        page,
        limit,
      },
      { headers: PUBLIC_CACHE_HEADERS }
    );
  }

  if (category || tag?.trim() || authorSlug?.trim()) {
    const archive = await getPublishedArchiveArticles({
      category: category || undefined,
      tag: tag?.trim() || undefined,
      authorSlug: authorSlug?.trim() || undefined,
      sort,
      locale,
      page,
      limit,
    });
    return NextResponse.json(
      {
        items: archive.items,
        total: archive.total,
        hasMore: archive.hasMore,
        page,
        limit,
      },
      { headers: PUBLIC_CACHE_HEADERS }
    );
  }

  const allLatest = await articlesRepository.getLatest(offset + limit + 1, locale);
  const items = allLatest.slice(offset, offset + limit);
  return NextResponse.json(
    {
      items,
      total: allLatest.length,
      hasMore: allLatest.length > offset + limit,
      page,
      limit,
    },
    { headers: PUBLIC_CACHE_HEADERS }
  );
}
