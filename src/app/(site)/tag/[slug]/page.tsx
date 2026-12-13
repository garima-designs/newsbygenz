import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Container } from "@/components/ui/Container";
import { TagArchiveView } from "@/features/articles/TagArchiveView";
import { getRequestLocale } from "@/i18n/server";
import { getCachedArticlesByTagSlug } from "@/services/cachedContent";

interface TagPageProps {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ page?: string; sort?: string }>;
}

const PAGE_SIZE = 12;

export async function generateMetadata({ params }: TagPageProps): Promise<Metadata> {
  const { slug } = await params;
  const label = slug
    .split("-")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
    .join(" ");

  return {
    title: `#${label} Stories`,
    description: `Browse verified reporting and explainers tagged ${label} on Khabar By GenZ.`,
  };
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
