import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { AdminPageSkeleton } from "@/features/admin/components/AdminPageSkeleton";
import { MediaManagerClient } from "@/features/admin/media/MediaManagerClient";
import { requireSession } from "@/server/auth/guards";
import { listMediaLibrary } from "@/server/repositories/adminOperations.service";

export const metadata: Metadata = {
  title: "Media Library | Khabar By GenZ CMS",
  robots: { index: false, follow: false },
};

async function AdminMediaContent() {
  await connection();
  const user = await requireSession();
  const data = await listMediaLibrary(1, 24);
  const canDelete = user.role === "super_admin" || user.role === "editor";
  return <MediaManagerClient initialData={data} canDelete={canDelete} />;
}

export default function AdminMediaPage() {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <AdminMediaContent />
    </Suspense>
  );
}
