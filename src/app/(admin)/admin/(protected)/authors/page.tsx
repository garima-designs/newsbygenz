import { Suspense } from "react";
import { connection } from "next/server";
import { AuthorsManagerClient } from "@/features/admin/authors/AuthorsManagerClient";
import { AdminPageSkeleton } from "@/features/admin/components/AdminPageSkeleton";
import { requireRole } from "@/server/auth/guards";
import { listAdminAuthors } from "@/server/repositories/adminTaxonomy.service";

async function AdminAuthorsContent() {
  await connection();
  const user = await requireRole(["super_admin", "editor"]);
  const data = await listAdminAuthors();
  return (
    <AuthorsManagerClient
      initialData={data}
      canEditUsers={user.role === "super_admin"}
      currentUserId={user.id}
    />
  );
}

export default function AdminAuthorsPage() {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <AdminAuthorsContent />
    </Suspense>
  );
}
