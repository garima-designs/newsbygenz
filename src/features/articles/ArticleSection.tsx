"use client";

import { SectionShell } from "@/components/layout/SectionShell";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { Carousel } from "@/components/ui/Carousel";
import { Reveal, RevealGroup } from "@/components/ui/Reveal";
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

const FIXED_GRID_CLASSES: Record<2 | 3 | 4, string> = {
  2: "grid auto-rows-fr grid-cols-1 items-stretch gap-5 sm:grid-cols-2",
  3: "grid auto-rows-fr grid-cols-1 items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-3",
  4: "grid auto-rows-fr grid-cols-1 items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-4",
};

/**
 * Unified article listing section:
 * - N=1: full-width spotlight card (55% image left, 45% content right)
 * - N=2/3/4: full-width equal-height CSS grid matching exact article count
 * - N>=5: responsive snap carousel (4 >=1280px, 3 >=1024px, 2 >=640px, 1 + peek)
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

  if (articles.length === 1) {
    const onlyArticle = articles[0];
    return (
      <SectionShell
        id={id}
        headingId={headingId}
        variant={sectionVariant}
        title={title}
        subtitle={subtitle}
        actionHref={actionHref}
        actionLabel={actionLabel}
      >
        <Reveal as="div" variant="fade-up">
          <ArticleCard
            article={onlyArticle}
            layout="spotlight"
            badgeLabel={resolveBadge(onlyArticle)}
            pillVariant={pillVariant}
          />
        </Reveal>
      </SectionShell>
    );
  }

  if (articles.length <= 4) {
    const count = articles.length as 2 | 3 | 4;
    return (
      <SectionShell
        id={id}
        headingId={headingId}
        variant={sectionVariant}
        title={title}
        subtitle={subtitle}
        actionHref={actionHref}
        actionLabel={actionLabel}
      >
        <RevealGroup
          as="div"
          variant="fade-up"
          staggerMs={60}
          className={FIXED_GRID_CLASSES[count]}
        >
          {articles.map((article) => (
            <ArticleCard
              key={article.id}
              article={article}
              badgeLabel={resolveBadge(article)}
              pillVariant={pillVariant}
              className="h-full w-full sm:w-full lg:w-full xl:w-full"
            />
          ))}
        </RevealGroup>
      </SectionShell>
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
