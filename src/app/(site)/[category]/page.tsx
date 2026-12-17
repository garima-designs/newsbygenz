import type { Metadata } from "next";
import { Suspense } from "react";
import {
  buildCategoryMetadata,
  CategoryPageSkeleton,
  CategoryRouteLoader,
} from "@/features/articles/CategoryRouteHelpers";
import { CATEGORIES } from "@/lib/categories.config";

interface CategoryPageProps {
  params: Promise<{ category: string }>;
  searchParams?: Promise<{ page?: string; tag?: string; sort?: string; lang?: string }>;
}

export function generateStaticParams() {
  return CATEGORIES.map((category) => ({
    category: category.slug,
  }));
}

export async function generateMetadata({
  params,
  searchParams,
}: CategoryPageProps): Promise<Metadata> {
  const [{ category: slug }, query] = await Promise.all([
    params,
    searchParams ? searchParams : Promise.resolve<{ lang?: string }>({}),
  ]);
  return buildCategoryMetadata(slug, query.lang);
}

async function Loader({ params, searchParams }: CategoryPageProps) {
  const { category: slug } = await params;
  return <CategoryRouteLoader rawSlug={slug} searchParams={searchParams} basePrefix="" />;
}

export default function CategoryPage({ params, searchParams }: CategoryPageProps) {
  return (
    <Suspense fallback={<CategoryPageSkeleton />}>
      <Loader params={params} searchParams={searchParams} />
    </Suspense>
  );
}
