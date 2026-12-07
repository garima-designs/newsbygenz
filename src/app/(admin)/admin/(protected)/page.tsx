import { requireSession } from "@/server/auth/guards";
import { getAdminDashboardData } from "@/server/repositories/adminDashboard.service";
import { AdminDashboardClient } from "@/features/admin/dashboard/AdminDashboardClient";

export default async function AdminDashboardPage() {
  const [user, initialData] = await Promise.all([requireSession(), getAdminDashboardData(7)]);

  return <AdminDashboardClient userName={user.name} initialData={initialData} />;
}
