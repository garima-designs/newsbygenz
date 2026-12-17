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
  searchParams?: Promise<{ page?: string; tag?: string; sort?: string; lang?: string }>;
}

export function generateStaticParams() {
  return CATEGORIES.map((category) => ({
    slug: category.slug,
  }));
}

export async function generateMetadata({
  params,
  searchParams,
}: CategorySlugPageProps): Promise<Metadata> {
  const [{ slug }, query] = await Promise.all([
    params,
    searchParams ? searchParams : Promise.resolve<{ lang?: string }>({}),
  ]);
  return buildCategoryMetadata(slug, query.lang);
}

async function Loader({ params, searchParams }: CategorySlugPageProps) {
  const { slug } = await params;
  return <CategoryRouteLoader rawSlug={slug} searchParams={searchParams} basePrefix="/category" />;
}

export default function CategorySlugPage({ params, searchParams }: CategorySlugPageProps) {
  return (
    <Suspense fallback={<CategoryPageSkeleton />}>
      <Loader params={params} searchParams={searchParams} />
    </Suspense>
  );
}
