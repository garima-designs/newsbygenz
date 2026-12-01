"use client";

import Link from "next/link";
import { SafeImage } from "@/components/ui/SafeImage";
import { useLocale, useMessages } from "@/i18n/context";
import { localized } from "@/i18n/localized";
import { getCategoryBySlug } from "@/lib/categories.config";
import { formatReadTime, splitTitleForHighlight } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { Article } from "@/types";

interface HeroContentProps {
  article: Article;
}

export function HeroContent({ article }: HeroContentProps) {
  const { locale } = useLocale();
  const messages = useMessages();
  const localizedArticle = localized(article, locale);
  const categoryLabel =
    messages.categories[article.category]?.label ??
    getCategoryBySlug(article.category)?.label ??
    article.category;
  const titleSegments = splitTitleForHighlight(
    localizedArticle.title,
    localizedArticle.titleHighlight
  );
  const isLongTitle = localizedArticle.title.length > 42;
  const isHindi = locale === "hi";

  return (
    <div key={article.id} className="animate-hero-slide-up space-y-4 md:space-y-5">
      {/* Category Label with 48x3 red underline */}
      <div className="inline-block">
        <span className="block font-heading text-[13px] font-bold tracking-[0.08em] text-text uppercase">
          {categoryLabel}
        </span>
        <span aria-hidden="true" className="mt-1.5 block h-[3px] w-12 bg-brand-red" />
      </div>

      {/* Condensed Hero Headline (with Devanagari leading & scale support) */}
      <h1
        className={cn(
          "line-clamp-3 font-display [overflow-wrap:anywhere] break-words text-text uppercase",
          isHindi
            ? "text-[clamp(1.85rem,7vw,2.35rem)] leading-[1.25] tracking-normal md:text-[clamp(2.2rem,3.9vw,3.4rem)]"
            : cn(
                "leading-[0.96] tracking-[-0.01em]",
                isLongTitle
                  ? "text-[clamp(2.25rem,8.5vw,2.75rem)] md:text-[clamp(2.5rem,4.3vw,4.25rem)]"
                  : "text-[clamp(2.25rem,9.5vw,2.75rem)] md:text-[clamp(2.75rem,5.2vw,5rem)]"
              )
        )}
      >
        <Link
          href={`/article/${article.slug}`}
          className="rounded-sm transition-opacity hover:opacity-90"
        >
          {titleSegments.map((segment, idx) =>
            segment.isHighlight ? (
              <span key={idx} className="text-brand-red italic">
                {segment.text}
              </span>
            ) : (
              <span key={idx}>{segment.text}</span>
            )
          )}
        </Link>
      </h1>

      {/* Meta Row: Read time | Avatar + Author */}
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-meta text-text">
          {formatReadTime(article.readTimeMinutes, locale)}
        </span>
        <span aria-hidden="true" className="h-4 w-px bg-border-strong" />
        <div className="flex items-center gap-2">
          <span className="relative h-7 w-7 shrink-0 overflow-hidden rounded-full border border-border bg-surface">
            <SafeImage
              src={article.author.avatar}
              alt={localizedArticle.authorName}
              width={28}
              height={28}
              className="h-full w-full object-cover"
            />
          </span>
          <span className="text-meta text-text">
            {messages.hero.by} {localizedArticle.authorName}
          </span>
        </div>
      </div>
    </div>
  );
}
