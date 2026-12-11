import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Container } from "@/components/ui/Container";
import { CategoryPageView } from "@/features/articles/CategoryPageView";
import { getRequestLocale } from "@/i18n/server";
import { SITE_CONFIG } from "@/lib/site.config";
import { CATEGORIES, getCategoryBySlug } from "@/lib/categories.config";
import { isCategorySlug } from "@/lib/categories.config";
import { getCachedCategoryArticles, getCachedCategoryMeta } from "@/services/cachedContent";

interface CategoryPageProps {
  params: Promise<{ category: string }>;
  searchParams?: Promise<{ page?: string; tag?: string }>;
}

const PAGE_SIZE = 12;

export function generateStaticParams() {
  return CATEGORIES.map((category) => ({
    category: category.slug,
  }));
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { category: slug } = await params;
  const fallback = getCategoryBySlug(slug);
  const category = await getCachedCategoryMeta(slug, fallback);

  if (!category) {
    return {
      title: "Section Not Found",
    };
  }

  const pageUrl = `${SITE_CONFIG.url}/${category.slug}`;
  return {
    title: category.label,
    description: category.description,
    alternates: {
      canonical: pageUrl,
      languages: {
        "en-IN": pageUrl,
        "hi-IN": `${pageUrl}?lang=hi`,
        "x-default": pageUrl,
      },
    },
  };
}

function CategorySkeleton() {
  return (
    <Container as="section" aria-label="Loading section" className="py-10">
      <div className="rounded-card border border-border bg-surface p-6 shadow-card md:p-10">
        <div className="skeleton-shimmer h-4 w-24 rounded-pill bg-bg" />
        <div className="skeleton-shimmer mt-3 h-10 w-56 rounded-thumb bg-bg" />
        <div className="mt-2 h-1 w-14 bg-brand-red/60" />
        <div className="skeleton-shimmer mt-4 h-5 w-2/3 rounded-pill bg-bg" />
      </div>
    </Container>
  );
}

async function CategoryLoader({ params, searchParams }: CategoryPageProps) {
  const [{ category: slug }, query, locale] = await Promise.all([
    params,
    searchParams ? searchParams : Promise.resolve<{ page?: string; tag?: string }>({}),
    getRequestLocale(),
  ]);
  const fallback = getCategoryBySlug(slug);
  const category = await getCachedCategoryMeta(slug, fallback);

  if (!category || !isCategorySlug(slug)) {
    notFound();
  }

  const allInCategory = await getCachedCategoryArticles(slug, 200, 0, locale);
  const activeTag = query?.tag?.trim() || undefined;
  const filtered = activeTag
    ? allInCategory.filter((item) => {
        const lower = activeTag.toLowerCase();
        return (
          item.tag?.toLowerCase() === lower ||
          (item.tags ?? []).some((t) => t.toLowerCase() === lower)
        );
      })
    : allInCategory;

  const page = Math.max(1, Number.parseInt(query?.page || "1", 10) || 1);
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const offset = (safePage - 1) * PAGE_SIZE;

  return (
    <CategoryPageView
      category={category}
      articles={filtered.slice(offset, offset + PAGE_SIZE)}
      total={total}
      page={safePage}
      totalPages={totalPages}
      activeTag={activeTag}
    />
  );
}

export default function CategoryPage({ params, searchParams }: CategoryPageProps) {
  return (
    <Suspense fallback={<CategorySkeleton />}>
      <CategoryLoader params={params} searchParams={searchParams} />
    </Suspense>
  );
}
