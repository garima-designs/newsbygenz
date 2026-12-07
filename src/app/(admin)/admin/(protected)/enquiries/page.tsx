import type { Metadata } from "next";
import { requireRole } from "@/server/auth/guards";
import { listAdminEnquiries } from "@/server/repositories/adminOperations.service";
import { EnquiriesManagerClient } from "@/features/admin/enquiries/EnquiriesManagerClient";

export const metadata: Metadata = {
  title: "Enquiries | Khabar By GenZ CMS",
  robots: { index: false, follow: false },
};

export default async function AdminEnquiriesPage() {
  await requireRole(["super_admin", "editor"]);
  const data = await listAdminEnquiries({ status: "all", page: 1, limit: 10 });
  return <EnquiriesManagerClient initialData={data} />;
}
