import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ApiAuthError,
  authErrorResponse,
  canAccessArticle,
  requireRole,
} from "@/server/auth/guards";
import { assertSameOrigin } from "@/server/auth/security";
import { connectToDatabase } from "@/server/db/connect";
import { ArticleModel } from "@/server/models";
import {
  getTranslationServiceStatus,
  isLanguageBundleReady,
  markArticleTranslationReviewed,
  readLanguageBundleFromDoc,
  runArticleTranslationById,
} from "@/server/services/translation";

const translateActionSchema = z.object({
  action: z.enum(["translate", "retry", "retranslate", "revert", "review"]).default("translate"),
  sourceLang: z.enum(["en", "hi"]).optional(),
  targetLang: z.enum(["en", "hi"]).optional(),
  confirmOverwriteManual: z.boolean().optional(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin", "editor", "author"], request);
    const { id } = await context.params;

    const rawBody = await request.json().catch(() => ({}));
    const parsed = translateActionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid translation request." },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const doc = await ArticleModel.findById(id).lean();
    if (!doc) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
    }
    if (!canAccessArticle(user, doc.author.toString())) {
      throw new ApiAuthError("Forbidden: authors may only manage their own articles.", 403);
    }

    const { action, sourceLang, targetLang, confirmOverwriteManual } = parsed.data;
    const docObj = doc as unknown as Record<string, unknown>;

    if (action === "review") {
      const lang = targetLang ?? "hi";
      const res = await markArticleTranslationReviewed(user, id, lang);
      const updatedDoc = await ArticleModel.findById(id).lean();
      return NextResponse.json({
        ...res,
        translations: (updatedDoc as { translations?: unknown } | null)?.translations,
        translationJob: (updatedDoc as { translationJob?: unknown } | null)?.translationJob,
      });
    }

    const resolvedTarget: "en" | "hi" =
      targetLang ?? (sourceLang ? (sourceLang === "en" ? "hi" : "en") : "hi");
    const resolvedSource: "en" | "hi" = sourceLang ?? (resolvedTarget === "en" ? "hi" : "en");
    const targetSnap = readLanguageBundleFromDoc(docObj, resolvedTarget);

    if (
      targetSnap.source === "manual" &&
      isLanguageBundleReady(targetSnap) &&
      !confirmOverwriteManual
    ) {
      return NextResponse.json(
        {
          error: `The ${resolvedTarget === "hi" ? "Hindi" : "English"} version was written or edited manually. Confirm overwrite before replacing it.`,
          requiresManualConfirm: true,
        },
        { status: 409 }
      );
    }

    const runResult = await runArticleTranslationById(id, {
      force: true,
      sourceLang: resolvedSource,
      actor: user,
      trigger: "manual",
    });

    const [freshDoc, serviceStatus] = await Promise.all([
      ArticleModel.findById(id).lean(),
      getTranslationServiceStatus(),
    ]);

    if (runResult.status === "failed" || runResult.status === "pending-retry") {
      return NextResponse.json(
        {
          ok: false,
          pendingRetry: runResult.status === "pending-retry",
          error:
            runResult.reason ||
            (runResult.status === "pending-retry"
              ? "Translation rate-limited; queued for retry."
              : "Translation failed."),
          result: runResult,
          translations: (freshDoc as { translations?: unknown } | null)?.translations,
          translationJob: (freshDoc as { translationJob?: unknown } | null)?.translationJob,
          translationStatus: serviceStatus,
        },
        { status: runResult.status === "pending-retry" ? 503 : 502 }
      );
    }

    if (runResult.status === "skipped") {
      return NextResponse.json(
        {
          ok: false,
          error: runResult.reason || "Translation skipped.",
          result: runResult,
          translations: (freshDoc as { translations?: unknown } | null)?.translations,
          translationJob: (freshDoc as { translationJob?: unknown } | null)?.translationJob,
          translationStatus: serviceStatus,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      result: runResult,
      article: freshDoc
        ? {
            title: freshDoc.title,
            titleHighlight: freshDoc.titleHighlight ?? "",
            excerpt: freshDoc.excerpt,
            body: freshDoc.body,
            keyPoints: freshDoc.keyPoints ?? [],
            pullQuote: freshDoc.pullQuote ?? "",
            titleHi: freshDoc.titleHi ?? "",
            titleHighlightHi: freshDoc.titleHighlightHi ?? "",
            excerptHi: freshDoc.excerptHi ?? "",
            bodyHi: freshDoc.bodyHi ?? "",
            pullQuoteHi: freshDoc.pullQuoteHi ?? "",
            heroImage: freshDoc.heroImage,
            seo: freshDoc.seo,
            translations: (freshDoc as { translations?: unknown }).translations,
            translationJob: (freshDoc as { translationJob?: unknown }).translationJob,
          }
        : null,
      translationStatus: serviceStatus,
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
