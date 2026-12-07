import { requireSession } from "@/server/auth/guards";
import { listAdminArticles } from "@/server/repositories/adminArticles.service";
import { listAdminAuthors, listAdminCategories } from "@/server/repositories/adminTaxonomy.service";
import { ArticlesManagerClient } from "@/features/admin/articles/ArticlesManagerClient";

export default async function AdminArticlesPage() {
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
