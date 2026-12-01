import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/Container";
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

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { category: slug } = await params;
  const category = getCategoryBySlug(slug);

  if (!category) {
    notFound();
  }

  return (
    <Container as="section" className="py-10">
      <div className="rounded-card border border-border bg-surface p-6 shadow-card md:p-10">
        <span className="text-meta text-muted">Category Section</span>
        <h1 className="text-section-title mt-2 text-text">{category.label}</h1>
        <div className="mt-2 h-1 w-14 bg-brand-red" />
        <p className="text-body mt-4 max-w-2xl text-muted">{category.description}</p>
      </div>
    </Container>
  );
}
