import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { AdminPageSkeleton } from "@/features/admin/components/AdminPageSkeleton";
import { SettingsManagerClient } from "@/features/admin/settings/SettingsManagerClient";
import { requireSession } from "@/server/auth/guards";
import { getSiteSettings } from "@/server/repositories/adminOperations.service";

export const metadata: Metadata = {
  title: "Settings | Khabar By GenZ CMS",
  robots: { index: false, follow: false },
};

async function AdminSettingsContent() {
  await connection();
  const user = await requireSession();
  const settings = await getSiteSettings();

  return (
    <SettingsManagerClient
      initialSettings={settings}
      canEditSiteSettings={user.role === "super_admin"}
      userEmail={user.email}
      userProfile={{
        name: user.name,
        avatar: user.avatar,
        authorTitle: user.authorTitle,
        bio: user.bio,
      }}
    />
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <AdminSettingsContent />
    </Suspense>
  );
}
