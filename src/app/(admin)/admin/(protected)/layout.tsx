import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { AdminShell } from "@/features/admin/components/AdminShell";
import { getAuthenticatedUser } from "@/server/auth/guards";
import { EnquiryModel } from "@/server/models";

export const metadata: Metadata = {
  title: {
    default: "Admin Console | Khabar By GenZ",
    template: "%s | Admin | Khabar By GenZ",
  },
  robots: { index: false, follow: false },
};

async function ProtectedAdminWrapper({ children }: { children: ReactNode }) {
  const user = await getAuthenticatedUser().catch(() => null);
  if (!user) {
    redirect("/admin/login");
  }
  const newEnquiriesCount = await EnquiryModel.countDocuments({ status: "new" }).catch(() => 0);

  return (
    <AdminShell user={user} newEnquiriesCount={newEnquiriesCount}>
      {children}
    </AdminShell>
  );
}

export default function ProtectedAdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--admin-canvas)]" />}>
      <ProtectedAdminWrapper>{children}</ProtectedAdminWrapper>
    </Suspense>
  );
}
