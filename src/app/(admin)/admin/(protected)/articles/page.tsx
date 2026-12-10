import { Suspense } from "react";
import { connection } from "next/server";
import { ArticlesManagerClient } from "@/features/admin/articles/ArticlesManagerClient";
import { AdminPageSkeleton } from "@/features/admin/components/AdminPageSkeleton";
import { requireSession } from "@/server/auth/guards";
import { listAdminArticles } from "@/server/repositories/adminArticles.service";
import { listAdminAuthors, listAdminCategories } from "@/server/repositories/adminTaxonomy.service";

async function AdminArticlesContent({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; sortBy?: string }>;
}) {
  await connection();
  const user = await requireSession();
  const sp = await searchParams;
  const tab =
    sp.tab === "published" || sp.tab === "draft" || sp.tab === "scheduled" || sp.tab === "archived"
      ? sp.tab
      : "all";
  const sortBy =
    sp.sortBy === "views" || sp.sortBy === "publishedAt" || sp.sortBy === "updatedAt"
      ? sp.sortBy
      : tab === "draft"
        ? "updatedAt"
        : "publishedAt";

  const [initialData, categoriesData, authorsData] = await Promise.all([
    listAdminArticles(user, { tab, sortBy, page: 1, limit: 10 }),
    listAdminCategories(),
    listAdminAuthors(),
  ]);

  return (
    <ArticlesManagerClient
      initialData={initialData}
      initialTab={tab}
      initialSortBy={sortBy}
      categoryOptions={categoriesData.items.map((c) => ({ value: c.slug, label: c.label }))}
      authorOptions={authorsData.items.map((a) => ({ value: a.id, label: a.name }))}
      canFilterByAuthor={user.role !== "author"}
    />
  );
}

export default function AdminArticlesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; sortBy?: string }>;
}) {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <AdminArticlesContent searchParams={searchParams} />
    </Suspense>
  );
}
