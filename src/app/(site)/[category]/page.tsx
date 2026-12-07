import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Container } from "@/components/ui/Container";
import { CategoryPageView } from "@/features/articles/CategoryPageView";
import { CATEGORIES, getCategoryBySlug } from "@/lib/categories.config";

interface CategoryPageProps {
  params: Promise<{ category: string }>;
}

export function generateStaticParams() {
  return CATEGORIES.map((category) => ({
    category: category.slug,
  }));
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { category: slug } = await params;
  const category = getCategoryBySlug(slug);

  if (!category) {
    return {
      title: "Section Not Found",
    };
  }

  return {
    title: category.label,
    description: category.description,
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

async function CategoryLoader({ params }: CategoryPageProps) {
  const { category: slug } = await params;
  const category = getCategoryBySlug(slug);

  if (!category) {
    notFound();
  }

  return <CategoryPageView category={category} />;
}

export default function CategoryPage({ params }: CategoryPageProps) {
  return (
    <Suspense fallback={<CategorySkeleton />}>
      <CategoryLoader params={params} />
    </Suspense>
  );
}
