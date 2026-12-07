import { requireRole } from "@/server/auth/guards";
import { listAdminAuthors } from "@/server/repositories/adminTaxonomy.service";
import { AuthorsManagerClient } from "@/features/admin/authors/AuthorsManagerClient";

export default async function AdminAuthorsPage() {
  const user = await requireRole(["super_admin", "editor"]);
  const data = await listAdminAuthors();
  return <AuthorsManagerClient initialData={data} canEditUsers={user.role === "super_admin"} />;
}
