import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { AdminPageSkeleton } from "@/features/admin/components/AdminPageSkeleton";
import { ShowsManagerClient } from "@/features/admin/shows/ShowsManagerClient";
import { requireRole } from "@/server/auth/guards";
import { listAdminShows, listAdminVideos } from "@/server/repositories/adminMediaShows.service";

export const metadata: Metadata = {
  title: "Shows & Videos | Khabar By GenZ CMS",
  robots: { index: false, follow: false },
};

async function ShowsContent() {
  await connection();
  await requireRole(["super_admin", "editor"]);
  const [showsData, videosData] = await Promise.all([listAdminShows(), listAdminVideos()]);
  return (
    <ShowsManagerClient
      initialShows={showsData.items as Parameters<typeof ShowsManagerClient>[0]["initialShows"]}
      initialVideos={videosData.items}
    />
  );
}

export default function AdminShowsPage() {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <ShowsContent />
    </Suspense>
  );
}
