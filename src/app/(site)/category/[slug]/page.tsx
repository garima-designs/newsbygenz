import type { Metadata } from "next";
import { Suspense } from "react";
import {
  buildCategoryMetadata,
  CategoryPageSkeleton,
  CategoryRouteLoader,
} from "@/features/articles/CategoryRouteHelpers";
import { CATEGORIES } from "@/lib/categories.config";

interface CategorySlugPageProps {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ page?: string; tag?: string }>;
}

export function generateStaticParams() {
  return CATEGORIES.map((category) => ({
    slug: category.slug,
  }));
}

export async function generateMetadata({ params }: CategorySlugPageProps): Promise<Metadata> {
  const { slug } = await params;
  return buildCategoryMetadata(slug, "/category");
}

async function Loader({ params, searchParams }: CategorySlugPageProps) {
  const { slug } = await params;
  return (
    <CategoryRouteLoader
      rawSlug={slug}
      searchParams={searchParams}
      basePrefix="/category"
    />
  );
}

export default function CategorySlugPage({ params, searchParams }: CategorySlugPageProps) {
  return (
    <Suspense fallback={<CategoryPageSkeleton />}>
      <Loader params={params} searchParams={searchParams} />
    </Suspense>
  );
}
