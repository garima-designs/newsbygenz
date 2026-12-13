"use client";

import { Fragment, type CSSProperties } from "react";
import Link from "next/link";
import { AuthorAvatar } from "@/components/ui/AuthorAvatar";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { useLocale, useMessages } from "@/i18n/context";
import { hasHindiTranslation, localized } from "@/i18n/localized";
import { resolveCategoryDisplayName } from "@/lib/categories.config";
import { formatReadTime, splitTitleForHighlight } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { Article } from "@/types";

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const LATIN_RE = /[A-Za-z]/;

function getHeroHeadlineTierClasses(charCount: number, isDevanagari: boolean): string {
  if (isDevanagari) {
    if (charCount <= 28) {
      return "text-[clamp(1.9rem,6.6vw,2.45rem)] leading-[1.4] tracking-normal md:text-[clamp(2.3rem,4vw,3.35rem)]";
    }
    if (charCount <= 45) {
      return "text-[clamp(1.75rem,6vw,2.25rem)] leading-[1.4] tracking-normal md:text-[clamp(2.1rem,3.5vw,3rem)]";
    }
    if (charCount <= 68) {
      return "text-[clamp(1.62rem,5.4vw,2.05rem)] leading-[1.42] tracking-normal md:text-[clamp(1.9rem,3.1vw,2.6rem)]";
    }
    if (charCount <= 95) {
      return "text-[clamp(1.5rem,4.9vw,1.88rem)] leading-[1.44] tracking-normal md:text-[clamp(1.72rem,2.7vw,2.25rem)]";
    }
    return "text-[clamp(1.38rem,4.4vw,1.7rem)] leading-[1.45] tracking-normal md:text-[clamp(1.55rem,2.35vw,1.95rem)]";
  }

  if (charCount <= 28) {
    return "text-[clamp(2.35rem,8vw,2.95rem)] leading-[1.04] tracking-[-0.01em] md:text-[clamp(2.9rem,4.7vw,4.5rem)]";
  }
  if (charCount <= 45) {
    return "text-[clamp(2.15rem,7.2vw,2.65rem)] leading-[1.04] tracking-[-0.01em] md:text-[clamp(2.6rem,4.1vw,3.95rem)]";
  }
  if (charCount <= 68) {
    return "text-[clamp(1.95rem,6.4vw,2.4rem)] leading-[1.06] tracking-[-0.01em] md:text-[clamp(2.25rem,3.5vw,3.3rem)]";
  }
  if (charCount <= 95) {
    return "text-[clamp(1.75rem,5.6vw,2.15rem)] leading-[1.08] tracking-[-0.01em] md:text-[clamp(1.95rem,3vw,2.75rem)]";
  }
  return "text-[clamp(1.55rem,5vw,1.9rem)] leading-[1.1] tracking-[-0.01em] md:text-[clamp(1.72rem,2.6vw,2.35rem)]";
}

interface HeroContentProps {
  article: Article;
}

export function HeroContent({ article }: HeroContentProps) {
  const { locale } = useLocale();
  const messages = useMessages();
  const { activeCategories } = useSiteSettings();
  const localizedArticle = localized(article, locale);
  const categoryLabel = resolveCategoryDisplayName(
    article.category,
    locale,
    activeCategories,
    messages.categories
  );
  const titleSegments = splitTitleForHighlight(
    localizedArticle.title,
    localizedArticle.titleHighlight
  );
  const isHindi = locale === "hi";
  const hasHindi = hasHindiTranslation(article);
  const effectiveLang = isHindi && hasHindi ? "hi" : "en";
  const usesDevanagari = isHindi || DEVANAGARI_RE.test(localizedArticle.title);
  const headlineTierClass = getHeroHeadlineTierClasses(
    localizedArticle.title.trim().length,
    usesDevanagari
  );
  let wordCounter = 0;

  return (
    <div
      key={`${article.id}-${locale}`}
      lang={effectiveLang}
      className="animate-hero-slide-up space-y-[var(--space-4)]"
    >
      {/* Category Label with 48x3 red underline drawing left-to-right */}
      <div className="flex flex-wrap items-center gap-[var(--space-3)]">
        <div className="inline-block">
          <span
            className={cn(
              "block font-heading text-[13px] font-bold text-text",
              !DEVANAGARI_RE.test(categoryLabel) && "tracking-[0.08em] uppercase"
            )}
          >
            {categoryLabel}
          </span>
          <span
            aria-hidden="true"
            className="animate-underline-draw mt-1.5 block h-[3px] w-12 bg-brand-red"
          />
        </div>
      </div>

      {/* Condensed Hero Headline (5 dynamic length tiers, no ellipsis, Devinagari-safe leading/padding) */}
      <h1
        className={cn(
          "line-clamp-4 overflow-visible py-[0.08em] font-display [overflow-wrap:anywhere] break-words text-text md:line-clamp-none",
          !usesDevanagari && "uppercase",
          headlineTierClass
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
              const isLatinHighlight =
                LATIN_RE.test(segment.text) && !DEVANAGARI_RE.test(segment.text);
              return (
                <span
                  key={segIdx}
                  data-latin={isLatinHighlight ? "true" : undefined}
                  className={cn(
                    "hero-word-mask relative inline-block overflow-visible pr-[0.14em] text-brand-red",
                    isLatinHighlight ? "italic" : "not-italic"
                  )}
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
