import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { AdminPageSkeleton } from "@/features/admin/components/AdminPageSkeleton";
import { HomepageManagerClient } from "@/features/admin/homepage/HomepageManagerClient";
import { requireRole } from "@/server/auth/guards";
import {
  getHomepageConfig,
  listPublishedArticleOptions,
} from "@/server/repositories/homepage.service";

export const metadata: Metadata = {
  title: "Homepage & Hero | Khabar By GenZ CMS",
  robots: { index: false, follow: false },
};

async function AdminHomepageContent() {
  await connection();
  await requireRole(["super_admin", "editor"]);
  const [config, publishedArticles] = await Promise.all([
    getHomepageConfig(),
    listPublishedArticleOptions(),
  ]);
  return <HomepageManagerClient initialConfig={config} publishedArticles={publishedArticles} />;
}

export default function AdminHomepagePage() {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <AdminHomepageContent />
    </Suspense>
  );
}
