import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { AuditLogsClient } from "@/features/admin/audit-logs/AuditLogsClient";
import { AdminPageSkeleton } from "@/features/admin/components/AdminPageSkeleton";
import { requireRole } from "@/server/auth/guards";
import { listAdminAuditLogs } from "@/server/repositories/adminMediaShows.service";

export const metadata: Metadata = {
  title: "Audit Logs | Khabar By GenZ CMS",
  robots: { index: false, follow: false },
};

async function AuditLogsContent() {
  await connection();
  await requireRole(["super_admin", "editor"]);
  const initialData = await listAdminAuditLogs({ page: 1, limit: 25 });
  return <AuditLogsClient initialData={initialData} />;
}

export default function AdminAuditLogsPage() {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <AuditLogsContent />
    </Suspense>
  );
}
