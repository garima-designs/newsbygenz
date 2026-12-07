import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { AdminPageSkeleton } from "@/features/admin/components/AdminPageSkeleton";
import { UsersManagerClient } from "@/features/admin/users/UsersManagerClient";
import { requireRole } from "@/server/auth/guards";
import { listAdminAuthors } from "@/server/repositories/adminTaxonomy.service";

export const metadata: Metadata = {
  title: "Users & Roles | Khabar By GenZ CMS",
  robots: { index: false, follow: false },
};

async function UsersContent() {
  await connection();
  const currentUser = await requireRole(["super_admin"]);
  const data = await listAdminAuthors();
  return <UsersManagerClient initialUsers={data.items} currentUserId={currentUser.id} />;
}

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <UsersContent />
    </Suspense>
  );
}
