import { articlesRepository } from "@/services/articles.repository";
import type { CategorySlug } from "@/types";
import type { ArticlePillVariant } from "./ArticleCard";
import { ArticleCarouselSection } from "./ArticleCarouselSection";

interface CategoryArticlesSectionProps {
  id: string;
  category: CategorySlug;
  title: string;
  subtitle: string;
  pillVariant?: ArticlePillVariant;
  limit?: number;
  viewAllHref?: string;
  tone?: "base" | "elevated";
}

export async function CategoryArticlesSection({
  id,
  category,
  title,
  subtitle,
  pillVariant = "white-blue",
  limit = 6,
  viewAllHref,
  tone = "base",
}: CategoryArticlesSectionProps) {
  const articles = await articlesRepository.getByCategory(category, { limit });

  return (
    <ArticleCarouselSection
      id={id}
      title={title}
      subtitle={subtitle}
      articles={articles}
      pillMode="tag"
      pillVariant={pillVariant}
      tone={tone}
      actionHref={viewAllHref}
      actionLabel="View all"
    />
  );
}
