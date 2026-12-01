"use client";

import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { useMessages } from "@/i18n/context";
import type { CategoryConfig } from "@/types";

interface CategoryPageViewProps {
  category: CategoryConfig;
}

export function CategoryPageView({ category }: CategoryPageViewProps) {
  const messages = useMessages();
  const localizedCategory = messages.categories[category.id];
  const label = localizedCategory?.label ?? category.label;
  const description = localizedCategory?.description ?? category.description;

  return (
    <Container as="section" className="py-10">
      <Breadcrumbs items={[{ label }]} />
      <div className="rounded-card border border-border bg-surface p-6 shadow-card md:p-10">
        <span className="text-meta text-muted">{messages.article.categoryBadge}</span>
        <h1 className="text-section-title mt-2 text-text">{label}</h1>
        <div className="mt-2 h-1 w-14 bg-brand-red" />
        <p className="text-body mt-4 max-w-2xl text-muted">{description}</p>
      </div>
    </Container>
  );
}
