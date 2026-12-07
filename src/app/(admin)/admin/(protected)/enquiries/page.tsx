import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { AdminPageSkeleton } from "@/features/admin/components/AdminPageSkeleton";
import { EnquiriesManagerClient } from "@/features/admin/enquiries/EnquiriesManagerClient";
import { requireRole } from "@/server/auth/guards";
import { listAdminEnquiries } from "@/server/repositories/adminOperations.service";

export const metadata: Metadata = {
  title: "Enquiries | Khabar By GenZ CMS",
  robots: { index: false, follow: false },
};

async function AdminEnquiriesContent() {
  await connection();
  await requireRole(["super_admin", "editor"]);
  const data = await listAdminEnquiries({ status: "all", page: 1, limit: 10 });
  return <EnquiriesManagerClient initialData={data} />;
}

export default function AdminEnquiriesPage() {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <AdminEnquiriesContent />
    </Suspense>
  );
}
