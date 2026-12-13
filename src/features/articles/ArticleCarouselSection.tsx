"use client";

import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { SectionShell } from "@/components/layout/SectionShell";
import { Carousel } from "@/components/ui/Carousel";
import { useLocale, useMessages } from "@/i18n/context";
import { resolveCategoryDisplayName } from "@/lib/categories.config";
import { filterArticlesForLocale, localized } from "@/i18n/localized";
import type { Article } from "@/types";
import { ArticleCard, type ArticlePillVariant } from "./ArticleCard";

interface ArticleCarouselSectionProps {
  id: string;
  title: string;
  subtitle: string;
  articles: readonly Article[];
  pillMode: "category" | "tag";
  pillVariant?: ArticlePillVariant;
  tone?: "base" | "elevated";
  mode?: "carousel" | "grid";
  actionHref?: string;
  actionLabel?: string;
}

export function ArticleCarouselSection({
  id,
  title,
  subtitle,
  articles: rawArticles,
  pillMode,
  pillVariant = "white-blue",
  tone = "base",
  actionHref,
  actionLabel,
}: ArticleCarouselSectionProps) {
  const { locale } = useLocale();
  const messages = useMessages();
  const { activeCategories } = useSiteSettings();
  const articles = filterArticlesForLocale(rawArticles, locale);

  if (articles.length === 0) {
    return null;
  }

  const headingId = `${id}-heading`;

  return (
    <SectionShell id={id} variant={tone === "elevated" ? "tinted" : "default"}>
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
        {articles.map((article) => {
          const categoryLabel = resolveCategoryDisplayName(
            article.category,
            locale,
            activeCategories,
            messages.categories
          );
          const badgeLabel =
            pillMode === "tag"
              ? localized(article, locale).tag || categoryLabel
              : categoryLabel;

          return (
            <ArticleCard
              key={article.id}
              article={article}
              badgeLabel={badgeLabel}
              pillVariant={pillVariant}
              layout="card"
            />
          );
        })}
      </Carousel>
    </SectionShell>
  );
}
