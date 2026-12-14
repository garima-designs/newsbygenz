"use client";

import { SectionShell } from "@/components/layout/SectionShell";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { Carousel } from "@/components/ui/Carousel";
import { useLocale, useMessages } from "@/i18n/context";
import { filterArticlesForLocale, localized } from "@/i18n/localized";
import { resolveCategoryDisplayName } from "@/lib/categories.config";
import type { Article } from "@/types";
import { ArticleCard, type ArticlePillVariant } from "./ArticleCard";

export interface ArticleSectionProps {
  id: string;
  title: string;
  subtitle: string;
  articles: readonly Article[];
  pillMode: "category" | "tag";
  pillVariant?: ArticlePillVariant;
  tone?: "base" | "elevated";
  actionHref?: string;
  actionLabel?: string;
}

/**
 * Unified editorial listing section across Latest News and all categories.
 * Every card uses the exact same `kbg-carousel-track` responsive card width and equal height
 * regardless of item count (sparse 1..4 sections leave clean trailing room instead of stretching),
 * while automatically hiding arrows and pagination dots whenever all cards fit in view.
 */
export function ArticleSection({
  id,
  title,
  subtitle,
  articles: rawArticles,
  pillMode,
  pillVariant = "white-blue",
  tone = "base",
  actionHref,
  actionLabel,
}: ArticleSectionProps) {
  const { locale } = useLocale();
  const messages = useMessages();
  const { activeCategories } = useSiteSettings();
  const articles = filterArticlesForLocale(rawArticles, locale);

  if (articles.length === 0) {
    return null;
  }

  const headingId = `${id}-heading`;
  const sectionVariant = tone === "elevated" ? "tinted" : "default";

  function resolveBadge(article: Article) {
    if (pillMode === "category") {
      return resolveCategoryDisplayName(
        article.category,
        locale,
        activeCategories,
        messages.categories
      );
    }
    return (
      localized(article, locale).tag ||
      resolveCategoryDisplayName(article.category, locale, activeCategories, messages.categories)
    );
  }

  return (
    <SectionShell id={id} ariaLabelledBy={headingId} variant={sectionVariant}>
      <Carousel
        ariaLabel={title}
        itemCount={articles.length}
        variant="articles"
        controlsPlacement="top-right"
        showDots
        dotColor="blue"
        header={{
          title,
          subtitle,
          headingId,
          actionHref,
          actionLabel,
        }}
      >
        {articles.map((article) => (
          <ArticleCard
            key={article.id}
            article={article}
            badgeLabel={resolveBadge(article)}
            pillVariant={pillVariant}
            className="h-full"
          />
        ))}
      </Carousel>
    </SectionShell>
  );
}
