import type { Metadata } from "next";
import { requireSession } from "@/server/auth/guards";
import { listMediaLibrary } from "@/server/repositories/adminOperations.service";
import { MediaManagerClient } from "@/features/admin/media/MediaManagerClient";

export const metadata: Metadata = {
  title: "Media Library | Khabar By GenZ CMS",
  robots: { index: false, follow: false },
};

export default async function AdminMediaPage() {
  const user = await requireSession();
  const data = await listMediaLibrary(1, 24);
  const canDelete = user.role === "super_admin" || user.role === "editor";
  return <MediaManagerClient initialData={data} canDelete={canDelete} />;
}
