"use client";

import Link from "next/link";
import { AdaptiveEditorialImage } from "@/components/ui/AdaptiveEditorialImage";
import { renderHighlightedText } from "@/features/search/highlightText";
import { useLocale, useMessages } from "@/i18n/context";
import { hasHindiTranslation, localized } from "@/i18n/localized";
import { formatReadTime } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { Article } from "@/types";

export type ArticlePillVariant = "white-blue" | "red-white";

interface ArticleCardProps {
  article: Article;
  badgeLabel: string;
  pillVariant?: ArticlePillVariant;
  layout?: "card" | "spotlight";
  highlightQuery?: string;
  showExcerpt?: boolean;
  className?: string;
}

export function ArticleCard({
  article,
  badgeLabel,
  pillVariant = "white-blue",
  layout = "card",
  highlightQuery,
  showExcerpt = false,
  className,
}: ArticleCardProps) {
  const { locale } = useLocale();
  const messages = useMessages();
  const localizedArticle = localized(article, locale);
  const hasHindi = hasHindiTranslation(article);
  const effectiveLang = locale === "hi" && hasHindi ? "hi" : "en";
  const readTime =
    effectiveLang === "hi" && article.translations?.hi?.readTimeMinutes
      ? article.translations.hi.readTimeMinutes
      : article.readTimeMinutes;
  const isSpotlight = layout === "spotlight";
  const hasDevanagariBadge = /[\u0900-\u097F]/.test(badgeLabel);
  const pillTextClass = hasDevanagariBadge || locale === "hi" ? "normal-case" : "uppercase";

  return (
    <Link
      href={`/article/${article.slug}`}
      prefetch={false}
      lang={effectiveLang}
      className={cn(
        "card-interactive group relative flex h-full w-full min-w-0 flex-col self-stretch overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface shadow-card dark:bg-surface-glass dark:shadow-glass dark:backdrop-blur-glass",
        isSpotlight && "md:flex-row",
        className
      )}
    >
      <div
        className={cn(
          "relative aspect-[16/10] w-full overflow-hidden rounded-t-[calc(var(--radius-card)-1px)] bg-bg-elevated",
          isSpotlight &&
            "md:aspect-[3/2] md:w-[55%] md:shrink-0 md:rounded-t-none md:rounded-l-[calc(var(--radius-card)-1px)]"
        )}
      >
        <AdaptiveEditorialImage
          article={article}
          src={article.thumbnail.src}
          alt={
            effectiveLang === "hi" && article.translations?.hi?.coverAlt?.trim()
              ? article.translations.hi.coverAlt
              : article.thumbnail.alt
          }
          blurDataURL={article.thumbnail.blurDataURL}
          loading="lazy"
          variant="card"
          focalPoint={article.heroImage?.focalPoint}
          sizes={
            isSpotlight
              ? "(max-width: 768px) 100vw, 48vw"
              : "(max-width: 639px) 84vw, (max-width: 1023px) 44vw, (max-width: 1439px) 320px, 340px"
          }
          className="card-interactive-img"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-bg/20 to-transparent"
        />
      </div>

      {!isSpotlight && (
        <span
          className={cn(
            "card-interactive-pill relative z-10 -mt-3.5 ml-4 self-start rounded-pill px-3.5 py-1 font-heading text-[11px] font-bold tracking-[0.06em] shadow-card",
            pillTextClass,
            pillVariant === "red-white"
              ? "bg-pill-red-bg text-pill-red-text"
              : "border border-border bg-pill-white-bg text-pill-white-text"
          )}
        >
          {badgeLabel}
        </span>
      )}

      <div
        className={cn(
          "flex flex-1 flex-col p-[var(--article-card-pad,16px)] pt-3",
          isSpotlight && "md:p-7 lg:p-8"
        )}
      >
        <div className="relative flex-1">
          {isSpotlight && (
            <span
              className={cn(
                "mb-3 inline-flex rounded-pill px-3.5 py-1 font-heading text-[11px] font-bold tracking-[0.06em] shadow-card",
                pillTextClass,
                pillVariant === "red-white"
                  ? "bg-pill-red-bg text-pill-red-text"
                  : "border border-border bg-pill-white-bg text-pill-white-text"
              )}
            >
              {badgeLabel}
            </span>
          )}
          <div className={cn(!isSpotlight && "min-h-[4.68em] sm:h-[4.68em]")}>
            <h3
              title={localizedArticle.title || undefined}
              className={cn(
                "line-clamp-3 py-[0.08em] font-heading text-[18px] leading-[1.42] font-bold [overflow-wrap:anywhere] [hyphens:manual] text-[var(--heading)] transition-colors duration-200",
                effectiveLang === "hi" && "leading-[1.5]",
                isSpotlight && "text-xl leading-snug md:text-2xl"
              )}
            >
              {localizedArticle.title
                ? highlightQuery
                  ? renderHighlightedText(localizedArticle.title, highlightQuery)
                  : localizedArticle.title
                : ""}
            </h3>
          </div>
          {(isSpotlight || showExcerpt) && localizedArticle.excerpt && (
            <p
              className={cn(
                "mt-2.5 line-clamp-2 text-sm leading-relaxed text-[var(--text-secondary)]",
                isSpotlight && "mt-3 line-clamp-3 md:text-base"
              )}
            >
              {highlightQuery
                ? renderHighlightedText(localizedArticle.excerpt, highlightQuery)
                : localizedArticle.excerpt}
            </p>
          )}
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
          <p className="text-meta text-muted">{formatReadTime(readTime, effectiveLang)}</p>
          <span className="inline-flex shrink-0 items-center gap-1 font-heading text-xs font-bold text-brand-red">
            <span className="relative after:absolute after:right-0 after:-bottom-0.5 after:left-0 after:h-[1.5px] after:origin-left after:scale-x-0 after:bg-brand-red after:transition-transform after:duration-200 group-hover:after:scale-x-100">
              {messages.actions.read}
            </span>
            <span aria-hidden="true" className="card-interactive-arrow">
              →
            </span>
          </span>
        </div>
      </div>
    </Link>
  );
}
