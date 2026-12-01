import { getMessages } from "@/i18n/messages";
import { getRequestLocale } from "@/i18n/server";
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
  const [articles, locale] = await Promise.all([
    articlesRepository.getByCategory(category, { limit }),
    getRequestLocale(),
  ]);
  const messages = getMessages(locale);
  const localizedSection =
    id in messages.sections ? messages.sections[id as keyof typeof messages.sections] : undefined;

  return (
    <ArticleCarouselSection
      id={id}
      title={localizedSection?.title ?? title}
      subtitle={localizedSection?.subtitle ?? subtitle}
      articles={articles}
      pillMode="tag"
      pillVariant={pillVariant}
      tone={tone}
      actionHref={viewAllHref}
      actionLabel={messages.actions.viewAll}
    />
  );
}
