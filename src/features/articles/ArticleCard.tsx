"use client";

import Link from "next/link";
import { SafeImage } from "@/components/ui/SafeImage";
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
  className?: string;
}

export function ArticleCard({
  article,
  badgeLabel,
  pillVariant = "white-blue",
  className,
}: ArticleCardProps) {
  const { locale } = useLocale();
  const messages = useMessages();
  const localizedArticle = localized(article, locale);
  const hasHindi = hasHindiTranslation(article);
  const effectiveLang = locale === "hi" && hasHindi ? "hi" : "en";
  const showEnglishBadge = locale === "hi" && !hasHindi;
  const readTime =
    effectiveLang === "hi" && article.translations?.hi?.readTimeMinutes
      ? article.translations.hi.readTimeMinutes
      : article.readTimeMinutes;

  return (
    <Link
      href={`/article/${article.slug}`}
      lang={effectiveLang}
      className={cn(
        "group relative flex w-[78vw] shrink-0 snap-start flex-col overflow-hidden rounded-card-sm border border-border bg-surface shadow-card transition-[transform,box-shadow,border-color] duration-300 ease-[var(--ease-out)] hover:-translate-y-1.5 hover:border-border-strong hover:shadow-glass active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 sm:w-[248px] lg:w-[252px] xl:w-[256px] dark:bg-surface-glass dark:shadow-glass dark:backdrop-blur-glass",
        className
      )}
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-bg-elevated">
        <SafeImage
          src={article.thumbnail.src}
          alt={article.thumbnail.alt}
          fill
          loading="lazy"
          placeholder={article.thumbnail.blurDataURL ? "blur" : undefined}
          blurDataURL={article.thumbnail.blurDataURL}
          sizes="(max-width: 640px) 78vw, (max-width: 1024px) 248px, 256px"
          className="object-cover transition-transform duration-300 ease-[var(--ease-out)] group-hover:scale-[1.06] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
        {showEnglishBadge && (
          <span
            lang="en"
            className="absolute top-2.5 right-2.5 z-10 rounded-pill border border-border bg-surface-glass-strong px-2 py-0.5 text-[10px] font-bold tracking-wider text-text uppercase shadow-xs backdrop-blur-glass"
          >
            {messages.article.englishOnlyBadge}
          </span>
        )}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-bg/20 to-transparent"
        />
      </div>

      <span
        className={cn(
          "relative z-10 -mt-3.5 ml-4 self-start rounded-pill px-3.5 py-1 font-heading text-[11px] font-bold tracking-[0.06em] uppercase shadow-card transition-transform duration-300 ease-[var(--ease-out)] group-hover:-translate-y-1 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0",
          pillVariant === "red-white"
            ? "bg-pill-red-bg text-pill-red-text"
            : "border border-border bg-pill-white-bg text-pill-white-text"
        )}
      >
        {badgeLabel}
      </span>

      <div className="flex flex-1 flex-col justify-between p-4 pt-3">
        <div className="relative">
          <h3 className="line-clamp-3 font-heading text-[16px] leading-[1.28] font-bold text-text md:text-[16.5px]">
            {localizedArticle.title}
          </h3>
          <span
            aria-hidden="true"
            className="mt-1.5 block h-[2px] w-10 origin-left scale-x-0 rounded-full bg-brand-red transition-transform duration-300 ease-[var(--ease-out)] group-hover:scale-x-100 motion-reduce:hidden"
          />
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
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
