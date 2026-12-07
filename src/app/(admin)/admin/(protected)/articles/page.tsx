import { Suspense } from "react";
import { connection } from "next/server";
import { ArticlesManagerClient } from "@/features/admin/articles/ArticlesManagerClient";
import { AdminPageSkeleton } from "@/features/admin/components/AdminPageSkeleton";
import { requireSession } from "@/server/auth/guards";
import { listAdminArticles } from "@/server/repositories/adminArticles.service";
import { listAdminAuthors, listAdminCategories } from "@/server/repositories/adminTaxonomy.service";

async function AdminArticlesContent() {
  await connection();
  const user = await requireSession();
  const [initialData, categoriesData, authorsData] = await Promise.all([
    listAdminArticles(user, { page: 1, limit: 10 }),
    listAdminCategories(),
    listAdminAuthors(),
  ]);

  return (
    <ArticlesManagerClient
      initialData={initialData}
      categoryOptions={categoriesData.items.map((c) => ({ value: c.slug, label: c.label }))}
      authorOptions={authorsData.items.map((a) => ({ value: a.id, label: a.name }))}
      canFilterByAuthor={user.role !== "author"}
    />
  );
}

export default function AdminArticlesPage() {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <AdminArticlesContent />
    </Suspense>
  );
}
