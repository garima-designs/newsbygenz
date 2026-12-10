"use client";

import { Fragment, type CSSProperties } from "react";
import Link from "next/link";
import { AuthorAvatar } from "@/components/ui/AuthorAvatar";
import { useLocale, useMessages } from "@/i18n/context";
import { hasHindiTranslation, localized } from "@/i18n/localized";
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
  const hasHindi = hasHindiTranslation(article);
  const effectiveLang = isHindi && hasHindi ? "hi" : "en";
  const showEnglishBadge = isHindi && !hasHindi;
  let wordCounter = 0;

  return (
    <div
      key={`${article.id}-${locale}`}
      lang={effectiveLang}
      className="animate-lang-swap animate-hero-slide-up space-y-4 md:space-y-5"
    >
      {/* Category Label with 48x3 red underline drawing left-to-right */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="inline-block">
          <span className="block font-heading text-[13px] font-bold tracking-[0.08em] text-text uppercase">
            {categoryLabel}
          </span>
          <span
            aria-hidden="true"
            className="animate-underline-draw mt-1.5 block h-[3px] w-12 bg-brand-red"
          />
        </div>
        {showEnglishBadge && (
          <span
            lang="en"
            className="rounded-pill border border-border bg-surface-glass-strong px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-text uppercase"
          >
            {messages.article.englishOnlyBadge}
          </span>
        )}
      </div>

      {/* Condensed Hero Headline (word-by-word mask slide-up + Devanagari support) */}
      <h1
        className={cn(
          "line-clamp-3 font-display [overflow-wrap:anywhere] break-words text-text uppercase",
          isHindi
            ? "text-[clamp(1.85rem,7vw,2.35rem)] leading-[1.25] tracking-normal md:text-[clamp(2.2rem,3.9vw,3.4rem)]"
            : cn(
                "leading-[1.03] tracking-[-0.01em]",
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
          {titleSegments.map((segment, segIdx) => {
            const words = segment.text.split(/(\s+)/);

            if (segment.isHighlight) {
              const highlightIndex = wordCounter++;
              return (
                <span
                  key={segIdx}
                  className="hero-word-mask relative inline-block overflow-visible pr-[0.14em] text-brand-red italic"
                >
                  <span
                    className="hero-word-inner relative inline-block pr-[0.06em] pb-1"
                    style={{ "--word-index": highlightIndex } as CSSProperties}
                  >
                    {segment.text}
                    <span
                      aria-hidden="true"
                      className="hero-highlight-underline absolute right-[0.08em] bottom-0 left-0 h-[3px] rounded-full bg-brand-red"
                    />
                  </span>
                </span>
              );
            }

            return (
              <Fragment key={segIdx}>
                {words.map((token, tokIdx) => {
                  if (!token) return null;
                  if (/^\s+$/.test(token)) {
                    return <Fragment key={`${segIdx}-${tokIdx}`}>{token}</Fragment>;
                  }
                  const idx = wordCounter++;
                  return (
                    <span key={`${segIdx}-${tokIdx}`} className="hero-word-mask">
                      <span
                        className="hero-word-inner"
                        style={{ "--word-index": idx } as CSSProperties}
                      >
                        {token}
                      </span>
                    </span>
                  );
                })}
              </Fragment>
            );
          })}
        </Link>
      </h1>

      {/* Meta Row: Read time | Avatar + Author */}
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-meta text-text">
          {formatReadTime(article.readTimeMinutes, locale)}
        </span>
        <span aria-hidden="true" className="h-4 w-px bg-border-strong" />
        <div className="flex items-center gap-2">
          <AuthorAvatar src={article.author.avatar} name={localizedArticle.authorName} size="xs" />
          <span className="text-meta text-text">
            {messages.hero.by} {localizedArticle.authorName}
          </span>
        </div>
      </div>
    </div>
  );
}
