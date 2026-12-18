import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { AdminPageSkeleton } from "@/features/admin/components/AdminPageSkeleton";
import { ArticleEditorClient } from "@/features/admin/editor/ArticleEditorClient";
import { utcToIstDateAndTime } from "@/lib/editorial";
import { canAccessArticle, requireSession } from "@/server/auth/guards";
import { connectToDatabase } from "@/server/db/connect";
import { ArticleModel } from "@/server/models";
import { getSiteSettings } from "@/server/repositories/adminOperations.service";
import {
  listAdminAuthors,
  listAdminCategories,
  listAdminTags,
} from "@/server/repositories/adminTaxonomy.service";
import { getTranslationServiceStatus } from "@/server/services/translation";

async function EditArticleContent({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const user = await requireSession();
  const { id } = await params;

  await connectToDatabase();
  const doc = await ArticleModel.findById(id).lean();
  if (!doc) notFound();
  if (!canAccessArticle(user, doc.author.toString())) {
    notFound();
  }

  const [catsData, authorsData, tagsData, settings, recentDocs, translationStatus] =
    await Promise.all([
      listAdminCategories(),
      listAdminAuthors(),
      listAdminTags(),
      getSiteSettings(),
      ArticleModel.find({ status: "published" })
        .sort({ publishedAt: -1 })
        .limit(30)
        .select("title slug category")
        .lean(),
      getTranslationServiceStatus(),
    ]);

  const localScheduled = utcToIstDateAndTime(doc.scheduledAt).combined;
  const localPublished = doc.publishedAt
    ? utcToIstDateAndTime(doc.publishedAt).combined
    : utcToIstDateAndTime(new Date()).combined;
  const rawDocAny = doc as unknown as {
    autoTranslate?: boolean | null;
    translationJob?: {
      status?: "idle" | "pending" | "pending-retry" | "done" | "failed";
      sourceLang?: "en" | "hi";
      targetLang?: "en" | "hi";
      lastError?: string;
    };
    translations?: {
      en?: {
        source?: "manual" | "auto";
        sourceLang?: "en" | "hi";
        translatedAt?: Date | string | null;
        edited?: boolean;
        reviewed?: boolean;
        jobStatus?: "idle" | "pending" | "pending-retry" | "done" | "failed";
        jobError?: string;
      };
      hi?: {
        title?: string;
        standfirst?: string;
        body?: string;
        heroHighlight?: string;
        keyPoints?: string[];
        pullQuote?: string;
        coverAlt?: string;
        coverCaption?: string;
        seoTitle?: string;
        seoDescription?: string;
        seoOgTitle?: string;
        seoOgDescription?: string;
        focusKeyword?: string;
        keywords?: string[];
        source?: "manual" | "auto";
        sourceLang?: "en" | "hi";
        translatedAt?: Date | string | null;
        edited?: boolean;
        reviewed?: boolean;
        jobStatus?: "idle" | "pending" | "pending-retry" | "done" | "failed";
        jobError?: string;
      };
    };
    displayMode?: string;
  };
  const hiDoc = rawDocAny.translations?.hi;
  const enDocMeta = rawDocAny.translations?.en;
  const rawDisplayMode = rawDocAny.displayMode;

  return (
    <ArticleEditorClient
      mode="edit"
      initialArticle={{
        id: doc._id.toString(),
        title: doc.title,
        titleHi: hiDoc?.title || doc.titleHi || "",
        titleHighlight: doc.titleHighlight ?? "",
        slug: doc.slug,
        excerpt: doc.excerpt,
        excerptHi: hiDoc?.standfirst || doc.excerptHi || "",
        language: doc.language === "hi" ? "hi" : "en",
        displayMode: rawDisplayMode === "stacked" ? "stacked" : "toggle",
        body: doc.body,
        bodyHi: hiDoc?.body || doc.bodyHi || "",
        keyPoints: doc.keyPoints ?? [],
        pullQuote: doc.pullQuote ?? "",
        pullQuoteHi: hiDoc?.pullQuote || doc.pullQuoteHi || "",
        translationsHi: {
          heroHighlight: hiDoc?.heroHighlight || doc.titleHighlightHi || "",
          keyPoints: Array.isArray(hiDoc?.keyPoints) ? hiDoc.keyPoints : [],
          coverAlt: hiDoc?.coverAlt || "",
          coverCaption: hiDoc?.coverCaption || "",
          seoTitle: hiDoc?.seoTitle || "",
          seoDescription: hiDoc?.seoDescription || "",
          seoOgTitle: hiDoc?.seoOgTitle || "",
          seoOgDescription: hiDoc?.seoOgDescription || "",
          focusKeyword: hiDoc?.focusKeyword || "",
          keywords: Array.isArray(hiDoc?.keywords) ? hiDoc.keywords : [],
        },
        category: doc.category,
        tag: doc.tag ?? "",
        tagHi: doc.tagHi ?? "",
        tags: doc.tags ?? [],
        authorId: doc.author.toString(),
        coAuthorIds: Array.isArray(doc.coAuthors) ? doc.coAuthors.map((c) => String(c)) : [],
        reviewRequested: Boolean(doc.reviewRequested),
        showInHero: doc.showInHero === undefined ? true : Boolean(doc.showInHero),
        allowComments: doc.allowComments === undefined ? true : Boolean(doc.allowComments),
        relatedArticleIds: Array.isArray(doc.relatedArticleIds)
          ? doc.relatedArticleIds.map((r) => String(r))
          : [],
        heroImage: {
          src: doc.heroImage?.src ?? "",
          alt: doc.heroImage?.alt ?? "",
          caption: doc.heroImage?.caption ?? "",
          credit: doc.heroImage?.credit ?? "",
          focalPoint: {
            x: doc.heroImage?.focalPoint?.x ?? 64,
            y: doc.heroImage?.focalPoint?.y ?? 42,
          },
        },
        heroImageStyle:
          (doc as { heroImageStyle?: string }).heroImageStyle === "graphic" ? "graphic" : "photo",
        thumbnailSrc:
          doc.thumbnail?.src && doc.thumbnail.src !== doc.heroImage?.src ? doc.thumbnail.src : "",
        status: doc.status as "draft" | "published" | "scheduled" | "archived",
        scheduledAt: localScheduled,
        publishedAt: localPublished,
        readTimeMinutes: doc.readTimeMinutes || "",
        isFeatured: Boolean(doc.isFeatured),
        featuredOrder: doc.featuredOrder ?? 0,
        seo: {
          title: doc.seo?.title ?? "",
          description: doc.seo?.description ?? "",
          ogTitle: (doc.seo as { ogTitle?: string } | undefined)?.ogTitle ?? "",
          ogDescription: (doc.seo as { ogDescription?: string } | undefined)?.ogDescription ?? "",
          ogImage: doc.seo?.ogImage ?? "",
          focusKeyword: (doc.seo as { focusKeyword?: string } | undefined)?.focusKeyword ?? "",
          keywords: Array.isArray((doc.seo as { keywords?: string[] } | undefined)?.keywords)
            ? ((doc.seo as { keywords?: string[] }).keywords as string[])
            : [],
          canonicalUrl: doc.seo?.canonicalUrl ?? "",
        },
        autoTranslate: rawDocAny.autoTranslate ?? null,
        translationJob: rawDocAny.translationJob
          ? {
              status: rawDocAny.translationJob.status ?? "idle",
              sourceLang: rawDocAny.translationJob.sourceLang,
              targetLang: rawDocAny.translationJob.targetLang,
              lastError: rawDocAny.translationJob.lastError,
            }
          : undefined,
        translationMeta: {
          en: enDocMeta
            ? {
                source: enDocMeta.source,
                sourceLang: enDocMeta.sourceLang,
                translatedAt: enDocMeta.translatedAt
                  ? new Date(enDocMeta.translatedAt).toISOString()
                  : undefined,
                edited: Boolean(enDocMeta.edited),
                reviewed: Boolean(enDocMeta.reviewed),
                jobStatus: enDocMeta.jobStatus ?? "idle",
                jobError: enDocMeta.jobError,
              }
            : undefined,
          hi: hiDoc
            ? {
                source: hiDoc.source,
                sourceLang: hiDoc.sourceLang,
                translatedAt: hiDoc.translatedAt
                  ? new Date(hiDoc.translatedAt).toISOString()
                  : undefined,
                edited: Boolean(hiDoc.edited),
                reviewed: Boolean(hiDoc.reviewed),
                jobStatus: hiDoc.jobStatus ?? "idle",
                jobError: hiDoc.jobError,
              }
            : undefined,
        },
      }}
      categories={catsData.items.map((c) => ({
        slug: c.slug,
        label: c.label,
        subTags: c.subTags,
      }))}
      authors={authorsData.items.map((a) => ({
        id: a.id,
        name: a.name,
        email: a.email,
        slug: a.slug,
      }))}
      availableTags={tagsData.items.map((t) => t.name)}
      canChooseAuthor={user.role !== "author"}
      maxFeatured={Number(settings.featuredCount ?? 4)}
      currentUserRole={user.role}
      currentUserId={user.id}
      translationStatus={translationStatus}
      globalAutoTranslate={settings.translation?.enabled !== false}
      relatedCandidates={recentDocs.map((d) => ({
        id: d._id.toString(),
        title: d.title,
        slug: d.slug,
        category: d.category,
      }))}
    />
  );
}

export default function EditArticlePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <EditArticleContent params={params} />
    </Suspense>
  );
}
