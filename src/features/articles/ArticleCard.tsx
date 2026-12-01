"use client";

import Link from "next/link";
import { SafeImage } from "@/components/ui/SafeImage";
import { useLocale } from "@/i18n/context";
import { localized } from "@/i18n/localized";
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
  const localizedArticle = localized(article, locale);

  return (
    <Link
      href={`/article/${article.slug}`}
      className={cn(
        "group flex w-[82vw] shrink-0 snap-start flex-col overflow-hidden rounded-card-sm border border-border bg-surface shadow-card transition-transform duration-200 hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:w-[280px] lg:w-[300px] dark:bg-surface-glass dark:shadow-glass dark:backdrop-blur-glass",
        className
      )}
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-bg-elevated">
        <SafeImage
          src={article.thumbnail.src}
          alt={article.thumbnail.alt}
          fill
          loading="lazy"
          sizes="(max-width: 640px) 82vw, (max-width: 1024px) 280px, 300px"
          className="object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      </div>

      <span
        className={cn(
          "relative z-10 -mt-3.5 ml-5 self-start rounded-pill px-3.5 py-1 font-heading text-[11px] font-bold tracking-[0.06em] uppercase shadow-card",
          pillVariant === "red-white"
            ? "bg-pill-red-bg text-pill-red-text"
            : "border border-border bg-pill-white-bg text-pill-white-text"
        )}
      >
        {badgeLabel}
      </span>

      <div className="flex flex-1 flex-col justify-between p-5 pt-3.5">
        <h3 className="line-clamp-3 font-heading text-[17px] leading-[1.25] font-bold text-text md:text-[18px]">
          {localizedArticle.title}
        </h3>
        <p className="text-meta mt-4 text-muted">
          {formatReadTime(article.readTimeMinutes, locale)}
        </p>
      </div>
    </Link>
  );
}
