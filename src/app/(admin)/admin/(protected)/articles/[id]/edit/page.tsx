import { notFound } from "next/navigation";
import { canAccessArticle, requireSession } from "@/server/auth/guards";
import { connectToDatabase } from "@/server/db/connect";
import { ArticleModel } from "@/server/models";
import { getSiteSettings } from "@/server/repositories/adminOperations.service";
import {
  listAdminAuthors,
  listAdminCategories,
  listAdminTags,
} from "@/server/repositories/adminTaxonomy.service";
import { ArticleEditorClient } from "@/features/admin/editor/ArticleEditorClient";

export default async function EditArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireSession();
  const { id } = await params;

  await connectToDatabase();
  const doc = await ArticleModel.findById(id).lean();
  if (!doc) notFound();
  if (!canAccessArticle(user, doc.author.toString())) {
    notFound();
  }

  const [catsData, authorsData, tagsData, settings] = await Promise.all([
    listAdminCategories(),
    listAdminAuthors(),
    listAdminTags(),
    getSiteSettings(),
  ]);

  const localScheduled = doc.scheduledAt
    ? new Date(doc.scheduledAt.getTime() - doc.scheduledAt.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    : "";

  return (
    <ArticleEditorClient
      mode="edit"
      initialArticle={{
        id: doc._id.toString(),
        title: doc.title,
        titleHi: doc.titleHi ?? "",
        titleHighlight: doc.titleHighlight ?? "",
        slug: doc.slug,
        excerpt: doc.excerpt,
        excerptHi: doc.excerptHi ?? "",
        body: doc.body,
        keyPoints: doc.keyPoints ?? [],
        category: doc.category,
        tag: doc.tag ?? "",
        tags: doc.tags ?? [],
        authorId: doc.author.toString(),
        heroImage: {
          src: doc.heroImage?.src ?? "",
          alt: doc.heroImage?.alt ?? "",
          caption: doc.heroImage?.caption ?? "",
          credit: doc.heroImage?.credit ?? "",
          focalPoint: {
            x: doc.heroImage?.focalPoint?.x ?? 50,
            y: doc.heroImage?.focalPoint?.y ?? 45,
          },
        },
        status: doc.status as "draft" | "published" | "scheduled" | "archived",
        scheduledAt: localScheduled,
        isFeatured: Boolean(doc.isFeatured),
        featuredOrder: doc.featuredOrder ?? 0,
        seo: {
          title: doc.seo?.title ?? "",
          description: doc.seo?.description ?? "",
        },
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
