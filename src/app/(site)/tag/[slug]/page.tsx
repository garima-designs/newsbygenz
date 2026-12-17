import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Container } from "@/components/ui/Container";
import { TagArchiveView } from "@/features/articles/TagArchiveView";
import { getRequestLocale } from "@/i18n/server";
import { buildStaticPageMetadata, resolveMetadataLocale } from "@/lib/seo";
import { getCachedArticlesByTagSlug } from "@/services/cachedContent";

interface TagPageProps {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ page?: string; sort?: string; lang?: string }>;
}

const PAGE_SIZE = 12;

export async function generateMetadata({ params, searchParams }: TagPageProps): Promise<Metadata> {
  const [{ slug }, query] = await Promise.all([
    params,
    searchParams ? searchParams : Promise.resolve<{ lang?: string }>({}),
  ]);
  const lang = resolveMetadataLocale(query.lang);
  const tagProbe = await getCachedArticlesByTagSlug(slug, 1, 1, lang).catch(() => null);

  if (!tagProbe?.exists) {
    return {
      title: "Topic Not Found",
      robots: { index: false, follow: false },
    };
  }

  const label =
    tagProbe.displayLabel ||
    slug
      .split("-")
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
      .join(" ");

  return buildStaticPageMetadata({
    pathname: `/tag/${slug}`,
    title: lang === "hi" ? `#${label} खबरें` : `#${label} Stories`,
    description:
      lang === "hi"
        ? `खबर बाय GenZ पर #${label} विषय से जुड़ी सत्यापित रिपोर्ट्स और विश्लेषण पढ़ें।`
        : `Browse verified reporting and explainers tagged ${label} on Khabar By GenZ.`,
    lang,
    // Avoid thin single-article tag archives consuming crawl budget in Search Console
    noIndex: tagProbe.total < 2,
  });
}

async function TagLoader({ params, searchParams }: TagPageProps) {
  const [{ slug }, query, locale] = await Promise.all([
    params,
    searchParams ? searchParams : Promise.resolve<{ page?: string; sort?: string }>({}),
    getRequestLocale(),
  ]);
  const sort = query?.sort === "popular" ? "popular" : "latest";
  const page = Math.max(1, Number.parseInt(query?.page || "1", 10) || 1);
  const { items, total, displayLabel, exists } = await getCachedArticlesByTagSlug(
    slug,
    page,
    PAGE_SIZE,
    locale,
    sort
  );

  if (!exists) {
    notFound();
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <TagArchiveView
      tagSlug={slug}
      displayLabel={displayLabel}
      articles={items}
      total={total}
      page={Math.min(page, totalPages)}
      totalPages={totalPages}
      sort={sort}
    />
  );
}

export default function TagPage({ params, searchParams }: TagPageProps) {
  return (
    <Suspense
      fallback={
        <Container className="py-12">
          <div className="skeleton-shimmer h-36 rounded-card bg-surface" />
        </Container>
      }
    >
      <TagLoader params={params} searchParams={searchParams} />
    </Suspense>
  );
}
