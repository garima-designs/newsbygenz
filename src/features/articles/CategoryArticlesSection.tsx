import { getMessages } from "@/i18n/messages";
import { getRequestLocale } from "@/i18n/server";
import { resolveCategoryDisplayName } from "@/lib/categories.config";
import { getCachedActiveCategories, getCachedCategoryArticles } from "@/services/cachedContent";
import type { Article, CategoryConfig, CategorySlug } from "@/types";
import type { ArticlePillVariant } from "./ArticleCard";
import { ArticleCarouselSection } from "./ArticleCarouselSection";

interface CategoryArticlesSectionProps {
  id: string;
  category: CategorySlug;
  categoryDoc?: CategoryConfig;
  prefetchedArticles?: readonly Article[];
  title?: string;
  subtitle?: string;
  pillVariant?: ArticlePillVariant;
  limit?: number;
  viewAllHref?: string;
  tone?: "base" | "elevated";
}

export async function CategoryArticlesSection({
  id,
  category,
  categoryDoc,
  prefetchedArticles,
  title,
  subtitle,
  pillVariant = "white-blue",
  limit = 8,
  viewAllHref,
  tone = "base",
}: CategoryArticlesSectionProps) {
  const locale = await getRequestLocale();
  const [articles, activeCategories] = await Promise.all([
    prefetchedArticles
      ? Promise.resolve(prefetchedArticles)
      : getCachedCategoryArticles(category, limit, 0, locale),
    categoryDoc ? Promise.resolve([categoryDoc]) : getCachedActiveCategories(),
  ]);

  if (articles.length === 0) {
    return null;
  }

  const messages = getMessages(locale);
  const localizedSection =
    id in messages.sections ? messages.sections[id as keyof typeof messages.sections] : undefined;
  const resolvedDoc = categoryDoc ?? activeCategories.find((item) => item.slug === category);
  const resolvedTitle =
    title ?? resolveCategoryDisplayName(category, locale, activeCategories, messages.categories);
  const resolvedSubtitle =
    subtitle ??
    (locale === "hi"
      ? resolvedDoc?.descriptionHi?.trim() ||
        localizedSection?.subtitle ||
        resolvedDoc?.description ||
        ""
      : resolvedDoc?.description?.trim() || localizedSection?.subtitle || "");

  return (
    <ArticleCarouselSection
      id={id}
      title={resolvedTitle}
      subtitle={resolvedSubtitle}
      articles={articles}
      pillMode="tag"
      pillVariant={pillVariant}
      tone={tone}
      mode="grid"
      actionHref={viewAllHref ?? `/${category}`}
      actionLabel={messages.actions.viewAll}
    />
  );
}
