import { Suspense } from "react";
import { connection } from "next/server";
import { AdminPageSkeleton } from "@/features/admin/components/AdminPageSkeleton";
import { ArticleEditorClient } from "@/features/admin/editor/ArticleEditorClient";
import { requireSession } from "@/server/auth/guards";
import { getSiteSettings } from "@/server/repositories/adminOperations.service";
import {
  listAdminAuthors,
  listAdminCategories,
  listAdminTags,
} from "@/server/repositories/adminTaxonomy.service";

async function NewArticleContent() {
  await connection();
  const user = await requireSession();
  const [catsData, authorsData, tagsData, settings] = await Promise.all([
    listAdminCategories({ status: "active" }),
    listAdminAuthors({ status: "active" }),
    listAdminTags(),
    getSiteSettings(),
  ]);

  const firstCat = catsData.items[0];
  const preferredAuthor =
    user.role === "author"
      ? user.id
      : (authorsData.items.find((a) => a.role !== "super_admin" && a.slug !== "super-admin")?.id ??
        authorsData.items[0]?.id ??
        user.id);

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
        body: "<p></p>",
        bodyHi: "",
        keyPoints: [],
        pullQuote: "",
        pullQuoteHi: "",
        category: firstCat?.slug ?? "politiq",
        tag: firstCat?.subTags[0] ?? "",
        tags: [],
        authorId: preferredAuthor,
        heroImage: {
          src: "/mock/articles/youth-push-digital-privacy-bill-hero.webp",
          alt: "",
          caption: "",
          credit: "Khabar By GenZ Desk",
          focalPoint: { x: 50, y: 45 },
        },
        thumbnailSrc: "",
        status: "draft",
        scheduledAt: "",
        publishedAt: "",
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
      authors={authorsData.items.map((a) => ({ id: a.id, name: a.name }))}
      availableTags={tagsData.items.map((t) => t.name)}
      canChooseAuthor={user.role !== "author"}
      maxFeatured={Number(settings.featuredCount ?? 4)}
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
