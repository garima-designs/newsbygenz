import { NextResponse } from "next/server";
import { authErrorResponse, requireRole, requireSession } from "@/server/auth/guards";
import { consumeEditorialRateLimit } from "@/server/auth/rateLimit";
import { assertSameOrigin } from "@/server/auth/security";
import { createAdminArticle, listAdminArticles } from "@/server/repositories/adminArticles.service";
import {
  runArticleTranslationById,
  scheduleBackgroundTranslation,
} from "@/server/services/translation";

export async function GET(request: Request) {
  try {
    const user = await requireSession(request);
    const { searchParams } = new URL(request.url);
    const tab = (searchParams.get("tab") || "all") as
      "all" | "published" | "draft" | "scheduled" | "archived";
    const data = await listAdminArticles(user, {
      tab,
      search: searchParams.get("search") || undefined,
      category: searchParams.get("category") || undefined,
      authorId: searchParams.get("author") || undefined,
      status: searchParams.get("status") || undefined,
      sortBy:
        (searchParams.get("sortBy") as "views" | "publishedAt" | "updatedAt") ||
        (tab === "draft" ? "updatedAt" : "publishedAt"),
      sortDir: searchParams.get("sortDir") === "asc" ? "asc" : "desc",
      page: Number.parseInt(searchParams.get("page") || "1", 10) || 1,
      limit: Number.parseInt(searchParams.get("limit") || "10", 10) || 10,
    });
    return NextResponse.json(data);
  } catch (error) {
    return authErrorResponse(error, "admin:articles:list");
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin", "editor", "author"], request);
    const body = (await request.json().catch(() => null)) as { isAutosave?: boolean } | null;
    const bucket = body?.isAutosave ? "article-autosave" : "article-write";
    const rate = await consumeEditorialRateLimit(bucket, user.id);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Too many requests. Please try again in ${rate.retryAfterSeconds} seconds.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    const created = await createAdminArticle(user, body);
    if (created.translationQueued) {
      scheduleBackgroundTranslation(() =>
        runArticleTranslationById(created.id, { actor: user, trigger: "publish" })
      );
    }
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return authErrorResponse(error, "admin:articles:create");
  }
}
