import { requireRole } from "@/server/auth/guards";
import { listAdminTags } from "@/server/repositories/adminTaxonomy.service";
import { TagsManagerClient } from "@/features/admin/tags/TagsManagerClient";

export default async function AdminTagsPage() {
  await requireRole(["super_admin", "editor"]);
  const data = await listAdminTags();
  return <TagsManagerClient initialData={data} />;
}
