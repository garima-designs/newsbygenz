import { Suspense } from "react";
import { connection } from "next/server";
import { AdminPageSkeleton } from "@/features/admin/components/AdminPageSkeleton";
import { TagsManagerClient } from "@/features/admin/tags/TagsManagerClient";
import { requireRole } from "@/server/auth/guards";
import { listAdminTags } from "@/server/repositories/adminTaxonomy.service";

async function AdminTagsContent() {
  await connection();
  await requireRole(["super_admin", "editor"]);
  const data = await listAdminTags();
  return <TagsManagerClient initialData={data} />;
}

export default function AdminTagsPage() {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <AdminTagsContent />
    </Suspense>
  );
}
