import { NextResponse } from "next/server";
import {
  ApiAuthError,
  authErrorResponse,
  canAccessArticle,
  requireRole,
  requireSession,
} from "@/server/auth/guards";
import { consumeEditorialRateLimit } from "@/server/auth/rateLimit";
import { assertSameOrigin } from "@/server/auth/security";
import { connectToDatabase } from "@/server/db/connect";
import { ArticleModel } from "@/server/models";
import {
  deleteAdminArticle,
  updateAdminArticle,
} from "@/server/repositories/adminArticles.service";
import {
  runArticleTranslationById,
  scheduleBackgroundTranslation,
} from "@/server/services/translation";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    const { id } = await context.params;
    await connectToDatabase();
    const doc = await ArticleModel.findById(id).lean();
    if (!doc) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
    }
    if (!canAccessArticle(user, doc.author.toString())) {
      throw new ApiAuthError("Forbidden: authors may only access their own articles.", 403);
    }
    return NextResponse.json({
      id: doc._id.toString(),
      title: doc.title,
      titleHi: doc.titleHi ?? "",
      titleHighlight: doc.titleHighlight ?? "",
      titleHighlightHi: doc.titleHighlightHi ?? "",
      slug: doc.slug,
      excerpt: doc.excerpt,
      excerptHi: doc.excerptHi ?? "",
      body: doc.body,
      bodyHi: doc.bodyHi ?? "",
      language: doc.language ?? "en",
      displayMode: (doc as { displayMode?: string }).displayMode ?? "toggle",
      autoTranslate: (doc as { autoTranslate?: boolean | null }).autoTranslate ?? null,
      translations: (doc as { translations?: unknown }).translations ?? undefined,
      translationJob: (doc as { translationJob?: unknown }).translationJob ?? undefined,
      keyPoints: doc.keyPoints ?? [],
      pullQuote: doc.pullQuote ?? "",
      pullQuoteHi: doc.pullQuoteHi ?? "",
      category: doc.category,
      tag: doc.tag ?? "",
      tagHi: doc.tagHi ?? "",
      tags: doc.tags ?? [],
      authorId: doc.author.toString(),
      heroImage: doc.heroImage,
      thumbnail: doc.thumbnail,
      status: doc.status,
      publishedAt: doc.publishedAt ? new Date(doc.publishedAt).toISOString() : null,
      scheduledAt: doc.scheduledAt ? new Date(doc.scheduledAt).toISOString() : null,
      isFeatured: Boolean(doc.isFeatured),
      featuredOrder: doc.featuredOrder ?? 0,
      latestOrder: doc.latestOrder ?? null,
      readTimeMinutes: doc.readTimeMinutes ?? 1,
      seo: doc.seo ?? {},
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin", "editor", "author"], request);
    const { id } = await context.params;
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

    const result = await updateAdminArticle(user, id, body);
    if (result.translationQueued) {
      scheduleBackgroundTranslation(() =>
        runArticleTranslationById(result.id, { actor: user, trigger: "publish" })
      );
    }
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Forbidden")) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return authErrorResponse(error, "admin:articles:update");
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin", "editor", "author"], request);
    const { id } = await context.params;
    const result = await deleteAdminArticle(user, id);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Forbidden")) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return authErrorResponse(error);
  }
}
