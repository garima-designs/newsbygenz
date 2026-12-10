"use client";

import { ScreenSection } from "@/components/layout/ScreenSection";
import { CarouselArrows } from "@/components/ui/Carousel";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { useCarousel } from "@/components/ui/useCarousel";
import { useReveal } from "@/hooks/useReveal";
import { useLocale, useMessages } from "@/i18n/context";
import { filterArticlesForLocale } from "@/i18n/localized";
import { getCategoryBySlug } from "@/lib/categories.config";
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
  const { settings } = useSiteSettings();
  const messages = useMessages();
  const articles = filterArticlesForLocale(
    rawArticles,
    locale,
    settings.showEnglishInHindiMode !== false
  );
  const { trackRef, canScrollPrev, canScrollNext, scrollPrev, scrollNext, trackProps } =
    useCarousel({ itemCount: articles.length });
  const { ref: revealRef, isVisible } = useReveal<HTMLDivElement>();

  const headingId = `${id}-heading`;

  if (articles.length === 0) {
    const emptyDueToHindiFilter = locale === "hi" && rawArticles.length > 0;
    return (
      <ScreenSection id={id} ariaLabelledBy={headingId} tone={tone}>
        <SectionHeader
          title={title}
          subtitle={subtitle}
          headingId={headingId}
          actionHref={actionHref}
          actionLabel={actionLabel}
        />
        <div className="mt-7 rounded-2xl border border-border bg-surface/80 px-6 py-10 text-center text-sm text-muted">
          {emptyDueToHindiFilter
            ? messages.article.emptyHindiFeed
            : locale === "hi"
              ? "इस अनुभाग में अभी कोई प्रकाशित खबर नहीं है।"
              : "No published stories in this section yet."}
        </div>
      </ScreenSection>
    );
  }

  return (
    <ScreenSection id={id} ariaLabelledBy={headingId} tone={tone}>
      <SectionHeader
        title={title}
        subtitle={subtitle}
        headingId={headingId}
        actionHref={actionHref}
        actionLabel={actionLabel}
        rightSlot={
          articles.length > 1 ? (
            <CarouselArrows
              canScrollPrev={canScrollPrev}
              canScrollNext={canScrollNext}
              onPrev={scrollPrev}
              onNext={scrollNext}
              sectionLabel={title}
            />
          ) : undefined
        }
      />

      <div
        ref={revealRef}
        role="region"
        aria-roledescription="carousel"
        aria-label={title}
        className="mt-7 w-full min-w-0 md:mt-10"
      >
        <div
          ref={trackRef}
          tabIndex={0}
          aria-label={`${title} stories`}
          data-reveal-group="true"
          data-revealed={isVisible ? "true" : "false"}
          {...trackProps}
          className="no-scrollbar flex snap-x snap-mandatory scroll-px-0 gap-4 overflow-x-auto px-0 py-2 focus:outline-none md:gap-5"
        >
          {articles.map((article) => {
            const categoryLabel =
              messages.categories[article.category]?.label ??
              getCategoryBySlug(article.category)?.label ??
              article.category;
            const badgeLabel = pillMode === "tag" ? (article.tag ?? categoryLabel) : categoryLabel;

            return (
              <ArticleCard
                key={article.id}
                article={article}
                badgeLabel={badgeLabel}
                pillVariant={pillVariant}
              />
            );
          })}
        </div>
      </div>
    </ScreenSection>
  );
}
