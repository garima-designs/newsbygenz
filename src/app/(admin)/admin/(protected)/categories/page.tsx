import { requireRole } from "@/server/auth/guards";
import { listAdminCategories } from "@/server/repositories/adminTaxonomy.service";
import { CategoriesManagerClient } from "@/features/admin/categories/CategoriesManagerClient";

export default async function AdminCategoriesPage() {
  await requireRole(["super_admin", "editor"]);
  const data = await listAdminCategories();
  return <CategoriesManagerClient initialData={data} />;
}
