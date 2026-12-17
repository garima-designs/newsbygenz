import type { Metadata } from "next";
import { EditorialInfoPage } from "@/features/static/EditorialInfoPage";
import { getMessages } from "@/i18n/messages";
import { buildStaticPageMetadata, resolveMetadataLocale } from "@/lib/seo";

interface StaticLangPageProps {
  searchParams?: Promise<{ lang?: string }>;
}

export async function generateMetadata({ searchParams }: StaticLangPageProps): Promise<Metadata> {
  const resolved = searchParams ? await searchParams : {};
  const lang = resolveMetadataLocale(resolved.lang);
  const copy = getMessages(lang).staticPages.careers;
  return buildStaticPageMetadata({
    pathname: "/careers",
    title: copy.metaTitle,
    description: copy.metaDescription,
    lang,
  });
}

export default function CareersPage() {
  return <EditorialInfoPage pageKey="careers" />;
}
