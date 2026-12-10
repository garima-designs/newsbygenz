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

async function AdminEnquiriesContent({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await connection();
  await requireRole(["super_admin", "editor"]);
  const sp = await searchParams;
  const initialStatus =
    sp.status === "new" || sp.status === "in_progress" || sp.status === "resolved"
      ? sp.status
      : "all";
  const data = await listAdminEnquiries({ status: initialStatus, page: 1, limit: 10 });
  return <EnquiriesManagerClient initialData={data} initialStatus={initialStatus} />;
}

export default function AdminEnquiriesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <AdminEnquiriesContent searchParams={searchParams} />
    </Suspense>
  );
}
