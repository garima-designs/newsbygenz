import { Suspense } from "react";
import { connection } from "next/server";
import { CategoriesManagerClient } from "@/features/admin/categories/CategoriesManagerClient";
import { AdminPageSkeleton } from "@/features/admin/components/AdminPageSkeleton";
import { requireRole } from "@/server/auth/guards";
import { listAdminCategories } from "@/server/repositories/adminTaxonomy.service";

async function AdminCategoriesContent() {
  await connection();
  await requireRole(["super_admin", "editor"]);
  const data = await listAdminCategories();
  return <CategoriesManagerClient initialData={data} />;
}

export default function AdminCategoriesPage() {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <AdminCategoriesContent />
    </Suspense>
  );
}
