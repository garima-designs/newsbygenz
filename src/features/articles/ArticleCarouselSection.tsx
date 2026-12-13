"use client";

import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { SectionShell } from "@/components/layout/SectionShell";
import { CarouselArrows } from "@/components/ui/Carousel";
import { useCarousel } from "@/components/ui/useCarousel";
import { useReveal } from "@/hooks/useReveal";
import { useLocale, useMessages } from "@/i18n/context";
import { filterArticlesForLocale } from "@/i18n/localized";
import { resolveCategoryDisplayName } from "@/lib/categories.config";
import { cn } from "@/lib/utils";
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
  mode = "carousel",
  actionHref,
  actionLabel,
}: ArticleCarouselSectionProps) {
  const { locale } = useLocale();
  const messages = useMessages();
  const { activeCategories } = useSiteSettings();
  const articles = filterArticlesForLocale(rawArticles, locale);
  const {
    trackRef,
    activeIndex,
    canScrollPrev,
    canScrollNext,
    scrollToIndex,
    scrollPrev,
    scrollNext,
    trackProps,
  } = useCarousel({ itemCount: articles.length });
  const { ref: revealRef, isVisible } = useReveal<HTMLDivElement>();

  const headingId = `${id}-heading`;

  if (articles.length === 0) {
    return null;
  }

  const isCarousel = mode === "carousel" ? articles.length > 1 : articles.length >= 5;
  const gridClassName =
    articles.length === 1
      ? "grid grid-cols-1 gap-4 py-2"
      : articles.length === 2
        ? "grid grid-cols-1 gap-4 py-2 md:grid-cols-2 md:gap-6"
        : articles.length === 3
          ? "grid grid-cols-1 gap-4 py-2 md:grid-cols-2 md:gap-6 lg:grid-cols-3"
          : "grid grid-cols-1 gap-4 py-2 md:grid-cols-2 md:gap-6 lg:grid-cols-4";

  return (
    <SectionShell
      id={id}
      variant={tone === "elevated" ? "tinted" : "default"}
      headingId={headingId}
      title={title}
      subtitle={subtitle}
      actionHref={actionHref}
      actionLabel={actionLabel}
      rightSlot={
        isCarousel ? (
          <CarouselArrows
            canScrollPrev={canScrollPrev}
            canScrollNext={canScrollNext}
            onPrev={scrollPrev}
            onNext={scrollNext}
            sectionLabel={title}
          />
        ) : undefined
      }
    >
      <div
        ref={revealRef}
        role="region"
        aria-roledescription={isCarousel ? "carousel" : undefined}
        aria-label={title}
        className="mt-6 w-full min-w-0 md:mt-8"
      >
        <div
          ref={trackRef}
          tabIndex={isCarousel ? 0 : undefined}
          aria-label={`${title} stories`}
          data-reveal-group="true"
          data-revealed={isVisible ? "true" : "false"}
          {...(isCarousel ? trackProps : {})}
          className={cn(
            isCarousel
              ? "no-scrollbar flex snap-x snap-mandatory scroll-px-0 items-stretch gap-4 overflow-x-auto px-0 py-2 focus:outline-none md:gap-5"
              : gridClassName
          )}
        >
          {articles.map((article) => {
            const categoryLabel = resolveCategoryDisplayName(
              article.category,
              locale,
              activeCategories,
              messages.categories
            );
            const badgeLabel = pillMode === "tag" ? (article.tag ?? categoryLabel) : categoryLabel;

            return (
              <ArticleCard
                key={article.id}
                article={article}
                badgeLabel={badgeLabel}
                pillVariant={pillVariant}
                layout={!isCarousel && articles.length === 1 ? "spotlight" : "card"}
                className={!isCarousel ? "w-full sm:w-full lg:w-full xl:w-full" : undefined}
              />
            );
          })}
        </div>

        {isCarousel && articles.length > 1 && (
          <div
            role="tablist"
            aria-label={`${title} slides`}
            className="mt-4 flex items-center justify-center gap-1 md:mt-5"
          >
            {articles.map((article, index) => {
              const isActive = index === activeIndex;
              return (
                <button
                  key={article.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`${title} ${index + 1} / ${articles.length}`}
                  onClick={() => scrollToIndex(index)}
                  className="inline-flex h-10 min-w-6 items-center justify-center rounded-pill px-1 md:h-8 md:min-w-4"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "block h-2 w-6 origin-center rounded-pill transition-[transform,background-color] duration-200 motion-reduce:transition-none",
                      isActive ? "scale-x-100 bg-brand-blue" : "scale-x-[0.35] bg-dot-inactive"
                    )}
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </SectionShell>
  );
}
