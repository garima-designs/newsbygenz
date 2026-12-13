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

  const [catsData, authorsData, tagsData, settings, recentDocs] = await Promise.all([
    listAdminCategories(),
    listAdminAuthors(),
    listAdminTags(),
    getSiteSettings(),
    ArticleModel.find({ status: "published" })
      .sort({ publishedAt: -1 })
      .limit(30)
      .select("title slug category")
      .lean(),
  ]);

  const localScheduled = utcToIstDateAndTime(doc.scheduledAt).combined;
  const localPublished = doc.publishedAt
    ? utcToIstDateAndTime(doc.publishedAt).combined
    : utcToIstDateAndTime(new Date()).combined;
  const hiDoc = (
    doc as {
      translations?: {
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
        };
      };
      displayMode?: string;
    }
  ).translations?.hi;
  const rawDisplayMode = (doc as { displayMode?: string }).displayMode;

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
          ogImage: doc.seo?.ogImage ?? "",
          canonicalUrl: doc.seo?.canonicalUrl ?? "",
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
