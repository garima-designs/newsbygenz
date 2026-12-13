"use client";

import Link from "next/link";
import { SafeImage } from "@/components/ui/SafeImage";
import { useLocale } from "@/i18n/context";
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
  className?: string;
}

export function ArticleCard({
  article,
  badgeLabel,
  pillVariant = "white-blue",
  layout = "card",
  className,
}: ArticleCardProps) {
  const { locale } = useLocale();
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
        "group relative flex h-full w-full min-w-0 flex-col self-stretch overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface shadow-card transition-[transform,box-shadow,border-color] duration-300 ease-[var(--ease-out)] hover:-translate-y-1 hover:border-border-strong hover:shadow-glass active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 dark:bg-surface-glass dark:shadow-glass dark:backdrop-blur-glass",
        isSpotlight && "md:flex-row",
        className
      )}
    >
      <div
        className={cn(
          "relative aspect-[3/2] w-full overflow-hidden rounded-t-[calc(var(--radius-card)-1px)] bg-bg-elevated",
          isSpotlight &&
            "md:w-[48%] md:shrink-0 md:rounded-t-none md:rounded-l-[calc(var(--radius-card)-1px)] lg:w-[46%]"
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
          className="object-cover transition-transform duration-300 ease-[var(--ease-out)] group-hover:scale-[1.05] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-bg/20 to-transparent"
        />
      </div>

      {!isSpotlight && (
        <span
          className={cn(
            "relative z-10 -mt-3.5 ml-4 self-start rounded-pill px-3.5 py-1 font-heading text-[11px] font-bold tracking-[0.06em] shadow-card transition-transform duration-300 ease-[var(--ease-out)] group-hover:-translate-y-1 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0",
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
            {localizedArticle.title}
          </h3>
          {isSpotlight && localizedArticle.excerpt && (
            <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-muted md:text-base">
              {localizedArticle.excerpt}
            </p>
          )}
          <span
            aria-hidden="true"
            className="mt-1.5 block h-[2px] w-10 origin-left scale-x-0 rounded-full bg-brand-red transition-transform duration-300 ease-[var(--ease-out)] group-hover:scale-x-100 motion-reduce:hidden"
          />
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <p className="text-meta text-muted">{formatReadTime(readTime, effectiveLang)}</p>
          <span
            aria-hidden="true"
            className="-translate-x-1 text-sm font-bold text-brand-red opacity-0 transition-[opacity,transform] duration-200 ease-[var(--ease-out)] group-hover:translate-x-0 group-hover:opacity-100 motion-reduce:hidden"
          >
            →
          </span>
        </div>
      </div>
    </Link>
  );
}
