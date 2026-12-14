import { Suspense } from "react";
import { connection } from "next/server";
import { AdminPageSkeleton } from "@/features/admin/components/AdminPageSkeleton";
import { ArticleEditorClient } from "@/features/admin/editor/ArticleEditorClient";
import { utcToIstDateAndTime } from "@/lib/editorial";
import { requireSession } from "@/server/auth/guards";
import { connectToDatabase } from "@/server/db/connect";
import { ArticleModel } from "@/server/models";
import { getSiteSettings } from "@/server/repositories/adminOperations.service";
import {
  listAdminAuthors,
  listAdminCategories,
  listAdminTags,
} from "@/server/repositories/adminTaxonomy.service";
import { getTranslationServiceStatus } from "@/server/services/translation";

async function NewArticleContent() {
  await connection();
  const user = await requireSession();
  await connectToDatabase();
  const [catsData, authorsData, tagsData, settings, recentDocs, translationStatus] =
    await Promise.all([
      listAdminCategories({ status: "active" }),
      listAdminAuthors({ status: "active" }),
      listAdminTags(),
      getSiteSettings(),
      ArticleModel.find({ status: "published" })
        .sort({ publishedAt: -1 })
        .limit(30)
        .select("title slug category")
        .lean(),
      getTranslationServiceStatus(),
    ]);

  const firstCat = catsData.items[0];
  const preferredAuthor =
    authorsData.items.find((a) => a.id === user.id)?.id ?? authorsData.items[0]?.id ?? user.id;

  return (
    <ArticleEditorClient
      mode="create"
      initialArticle={{
        title: "",
        titleHi: "",
        titleHighlight: "",
        slug: "",
        excerpt: "",
        excerptHi: "",
        language: settings.defaultLanguage === "hi" ? "hi" : "en",
        displayMode: "toggle",
        body: "<p></p>",
        bodyHi: "",
        keyPoints: [],
        pullQuote: "",
        pullQuoteHi: "",
        translationsHi: {
          heroHighlight: "",
          keyPoints: [],
          coverAlt: "",
          coverCaption: "",
          seoTitle: "",
          seoDescription: "",
        },
        category: firstCat?.slug ?? "politiq",
        tag: firstCat?.subTags[0] ?? "",
        tagHi: "",
        tags: [],
        authorId: preferredAuthor,
        heroImage: {
          src: "",
          alt: "",
          caption: "",
          credit: "",
          focalPoint: { x: 64, y: 42 },
        },
        heroImageStyle: "photo",
        thumbnailSrc: "",
        status: "draft",
        scheduledAt: "",
        publishedAt: utcToIstDateAndTime(new Date()).combined,
        readTimeMinutes: "",
        isFeatured: false,
        featuredOrder: 0,
        seo: { title: "", description: "", ogImage: "" },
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

export default function NewArticlePage() {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <NewArticleContent />
    </Suspense>
  );
}
