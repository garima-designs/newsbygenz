import { NextResponse } from "next/server";
import { resolveLocale } from "@/i18n/config";
import { extractClientIp, rateLimiter } from "@/server/auth/rateLimit";
import { publishDueScheduledArticles } from "@/server/repositories/mongoArticles.repository";
import { articlesRepository } from "@/services/articles.repository";
import type { CategorySlug } from "@/types";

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
  const category = searchParams.get("category") as CategorySlug | null;
  const tag = searchParams.get("tag");
  const q = searchParams.get("q");
  const rawLang = searchParams.get("lang") ?? searchParams.get("locale");
  const locale = rawLang ? resolveLocale(rawLang) : undefined;
  const limit = Math.min(
    50,
    Math.max(1, Number.parseInt(searchParams.get("limit") || "12", 10) || 12)
  );
  const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
  const offset = (page - 1) * limit;

  await publishDueScheduledArticles().catch(() => 0);

  let items;
  if (q?.trim()) {
    const all = await articlesRepository.search(q.trim(), { locale });
    items = all.slice(offset, offset + limit);
  } else if (tag?.trim()) {
    items = await articlesRepository.getByTag(tag.trim(), limit, category || undefined, locale);
  } else if (category) {
    items = await articlesRepository.getByCategory(category, { limit, offset, locale });
  } else {
    const latest = await articlesRepository.getLatest(offset + limit, locale);
    items = latest.slice(offset, offset + limit);
  }

  return NextResponse.json({ items, page, limit });
}
