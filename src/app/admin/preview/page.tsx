import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PreviewFrameClient } from "@/features/admin/editor/PreviewFrameClient";
import { buildSafeArticleHtmlAndToc } from "@/features/articles/articleHtml.utils";
import { requireSession } from "@/server/auth/guards";
import { connectToDatabase } from "@/server/db/connect";
import { PreviewDraftModel } from "@/server/models";
import { getSiteSettings } from "@/server/repositories/adminOperations.service";
import {
  getCachedActiveCategories,
  getCachedAdjacentCategoryArticles,
  getCachedCategoryArticles,
  getCachedRelatedArticles,
  getCachedTrendingArticles,
} from "@/services/cachedContent";
import type { Article } from "@/types";

export const metadata: Metadata = {
  title: "Editorial Preview | Khabar By GenZ CMS",
  robots: { index: false, follow: false },
};

interface AdminPreviewPageProps {
  searchParams: Promise<{ token?: string; theme?: string; lang?: string }>;
}

async function PreviewContent({ searchParams }: AdminPreviewPageProps) {
  await connection();
  await requireSession();
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token.trim() : "";
  const initialLang = params.lang === "hi" ? "hi" : "en";
  const initialTheme =
    params.theme === "dark" || params.theme === "light" || params.theme === "system"
      ? params.theme
      : "system";

  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg p-6 text-center text-text">
        <div className="max-w-md space-y-3 rounded-2xl border border-border bg-surface p-8 shadow-card">
          <h1 className="font-heading text-xl font-bold">Missing preview token</h1>
          <p className="text-sm text-muted">
            Open Preview from the article editor to inspect unsaved changes.
          </p>
          <Link
            href="/admin/articles"
            className="inline-block text-xs font-bold text-link underline"
          >
            Return to Articles
          </Link>
        </div>
      </div>
    );
  }

  await connectToDatabase();
  const draftDoc = await PreviewDraftModel.findOne({
    token,
    expiresAt: { $gt: new Date() },
  }).lean();

  if (!draftDoc) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg p-6 text-center text-text">
        <div className="max-w-md space-y-3 rounded-2xl border border-border bg-surface p-8 shadow-card">
          <h1 className="font-heading text-xl font-bold">Preview session expired</h1>
          <p className="text-sm text-muted">
            Click Preview inside the article editor again to refresh the live preview snapshot.
          </p>
          <Link
            href="/admin/articles"
            className="inline-block text-xs font-bold text-link underline"
          >
            Return to Articles
          </Link>
        </div>
      </div>
    );
  }

  const article = JSON.parse(draftDoc.payloadJson) as Article;
  const { html: safeBodyHtml, toc } = buildSafeArticleHtmlAndToc(article.bodyHtml, article.body);
  const hiBodySource = article.translations?.hi?.body?.trim() || article.bodyHi?.trim() || "";
  const hiParsed = hiBodySource ? buildSafeArticleHtmlAndToc(hiBodySource, []) : null;

  const [siteSettings, activeCats, relatedArticles, trendingArticles, categoryArticles, adjacent] =
    await Promise.all([
      getSiteSettings(),
      getCachedActiveCategories(),
      getCachedRelatedArticles(article, 4).catch(() => []),
      getCachedTrendingArticles(5).catch(() => []),
      getCachedCategoryArticles(article.category, 6).catch(() => []),
      getCachedAdjacentCategoryArticles(article).catch(() => ({ prev: null, next: null })),
    ]);

  return (
    <PreviewFrameClient
      article={article}
      safeBodyHtml={safeBodyHtml}
      toc={toc}
      safeBodyHtmlHi={hiParsed?.html}
      tocHi={hiParsed?.toc}
      relatedArticles={relatedArticles}
      trendingArticles={trendingArticles}
      moreInCategory={categoryArticles.filter((a) => a.slug !== article.slug)}
      moreByAuthor={[]}
      adjacent={adjacent}
      activeCategories={activeCats}
      siteSettings={siteSettings}
      initialLocale={initialLang}
      initialTheme={initialTheme}
    />
  );
}

export default function AdminPreviewPage({ searchParams }: AdminPreviewPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-bg text-sm text-muted">
          Loading live article preview...
        </div>
      }
    >
      <PreviewContent searchParams={searchParams} />
    </Suspense>
  );
}
