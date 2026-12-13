"use client";

import Link from "next/link";
import { SafeImage } from "@/components/ui/SafeImage";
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
      lang={effectiveLang}
      className={cn(
        "card-interactive group relative flex h-full w-full min-w-0 flex-col self-stretch overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface shadow-card dark:bg-surface-glass dark:shadow-glass dark:backdrop-blur-glass",
        isSpotlight && "md:flex-row",
        className
      )}
    >
      <div
        className={cn(
          "relative aspect-[3/2] w-full overflow-hidden rounded-t-[calc(var(--radius-card)-1px)] bg-bg-elevated",
          isSpotlight &&
            "md:w-[55%] md:shrink-0 md:rounded-t-none md:rounded-l-[calc(var(--radius-card)-1px)]"
        )}
      >
        <SafeImage
          src={article.thumbnail.src}
          alt={
            effectiveLang === "hi" && article.translations?.hi?.coverAlt?.trim()
              ? article.translations.hi.coverAlt
              : article.thumbnail.alt
          }
          fill
          loading="lazy"
          placeholder={article.thumbnail.blurDataURL ? "blur" : undefined}
          blurDataURL={article.thumbnail.blurDataURL}
          sizes={
            isSpotlight
              ? "(max-width: 768px) 100vw, 48vw"
              : "(max-width: 639px) 88vw, (max-width: 1023px) 46vw, (max-width: 1535px) 320px, 360px"
          }
          className="card-interactive-img object-cover"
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

      <div className={cn("flex flex-1 flex-col p-4 pt-3", isSpotlight && "md:p-7 lg:p-8")}>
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
          <h3
            className={cn(
              "line-clamp-3 py-[0.14em] font-heading text-[18px] leading-[1.35] font-bold [overflow-wrap:anywhere] [hyphens:manual] text-text",
              effectiveLang === "hi" && "leading-[1.52]",
              isSpotlight && "text-xl leading-snug md:text-2xl"
            )}
          >
            {localizedArticle.title
              ? highlightQuery
                ? renderHighlightedText(localizedArticle.title, highlightQuery)
                : localizedArticle.title
              : ""}
          </h3>
          {(isSpotlight || showExcerpt) && localizedArticle.excerpt && (
            <p
              className={cn(
                "mt-2.5 line-clamp-2 text-sm leading-relaxed text-muted",
                isSpotlight && "mt-3 line-clamp-3 md:text-base"
              )}
            >
              {highlightQuery
                ? renderHighlightedText(localizedArticle.excerpt, highlightQuery)
                : localizedArticle.excerpt}
            </p>
          )}
          <span
            aria-hidden="true"
            className="card-interactive-underline mt-1.5 block h-[2px] w-10 origin-left scale-x-0 rounded-full bg-brand-red motion-reduce:hidden"
          />
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <p className="text-meta text-muted">{formatReadTime(readTime, effectiveLang)}</p>
          <span className="inline-flex items-center gap-1 font-heading text-xs font-bold text-brand-red">
            <span>{messages.actions.read}</span>
            <span aria-hidden="true" className="card-interactive-arrow">
              →
            </span>
          </span>
        </div>
      </div>
    </Link>
  );
}
