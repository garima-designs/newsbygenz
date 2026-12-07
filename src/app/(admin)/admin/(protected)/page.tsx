import { Suspense } from "react";
import { connection } from "next/server";
import { AdminPageSkeleton } from "@/features/admin/components/AdminPageSkeleton";
import { AdminDashboardClient } from "@/features/admin/dashboard/AdminDashboardClient";
import { requireSession } from "@/server/auth/guards";
import { getAdminDashboardData } from "@/server/repositories/adminDashboard.service";

async function AdminDashboardContent() {
  await connection();
  const user = await requireSession();
  const initialData = await getAdminDashboardData(7);

  return <AdminDashboardClient userName={user.name} initialData={initialData} />;
}

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <AdminDashboardContent />
    </Suspense>
  );
}
