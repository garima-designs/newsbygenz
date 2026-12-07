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
        body: "<p></p>",
        keyPoints: [],
        category: firstCat?.slug ?? "politiq",
        tag: firstCat?.subTags[0] ?? "",
        tags: [],
        authorId: user.id,
        heroImage: {
          src: "/mock/articles/youth-push-digital-privacy-bill-hero.webp",
          alt: "",
          caption: "",
          credit: "Khabar By GenZ Desk",
          focalPoint: { x: 50, y: 45 },
        },
        status: "draft",
        scheduledAt: "",
        isFeatured: false,
        featuredOrder: 0,
        seo: { title: "", description: "" },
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
