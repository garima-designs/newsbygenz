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
      return "text-[clamp(1.85rem,6.5vw,2.45rem)] leading-[1.38] tracking-normal md:text-[clamp(2.25rem,3.8vw,3.25rem)]";
    }
    if (charCount <= 45) {
      return "text-[clamp(1.7rem,5.8vw,2.2rem)] leading-[1.4] tracking-normal md:text-[clamp(2.05rem,3.4vw,2.9rem)]";
    }
    if (charCount <= 68) {
      return "text-[clamp(1.55rem,5.2vw,2rem)] leading-[1.42] tracking-normal md:text-[clamp(1.85rem,3vw,2.5rem)]";
    }
    if (charCount <= 95) {
      return "text-[clamp(1.42rem,4.7vw,1.82rem)] leading-[1.44] tracking-normal md:text-[clamp(1.68rem,2.6vw,2.15rem)]";
    }
    return "text-[clamp(1.32rem,4.2vw,1.65rem)] leading-[1.46] tracking-normal md:text-[clamp(1.5rem,2.25vw,1.88rem)]";
  }

  if (charCount <= 28) {
    return "text-[clamp(2.35rem,8vw,3rem)] leading-[0.98] tracking-[-0.01em] md:text-[clamp(3rem,4.8vw,4.55rem)]";
  }
  if (charCount <= 45) {
    return "text-[clamp(2.15rem,7.2vw,2.7rem)] leading-[1] tracking-[-0.01em] md:text-[clamp(2.65rem,4.1vw,4rem)]";
  }
  if (charCount <= 68) {
    return "text-[clamp(1.9rem,6.3vw,2.35rem)] leading-[1.03] tracking-[-0.01em] md:text-[clamp(2.25rem,3.5vw,3.3rem)]";
  }
  if (charCount <= 95) {
    return "text-[clamp(1.7rem,5.5vw,2.1rem)] leading-[1.05] tracking-[-0.01em] md:text-[clamp(1.95rem,2.95vw,2.7rem)]";
  }
  return "text-[clamp(1.52rem,4.8vw,1.88rem)] leading-[1.08] tracking-[-0.01em] md:text-[clamp(1.72rem,2.5vw,2.3rem)]";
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
      className="animate-hero-crossfade space-y-4"
    >
      {/* Category Label + 44x3px Brand-Red Accent Bar */}
      <div className="inline-block">
        <span
          className={cn(
            "block font-heading text-xs font-bold text-[var(--heading)] sm:text-[13px]",
            !DEVANAGARI_RE.test(categoryLabel) && "tracking-[0.09em] uppercase"
          )}
        >
          {categoryLabel}
        </span>
        <span
          aria-hidden="true"
          className="animate-underline-draw mt-1.5 block h-[3px] w-11 rounded-full bg-brand-red"
        />
      </div>

      {/* Editorial Headline */}
      <h1
        className={cn(
          "overflow-visible py-[0.06em] [overflow-wrap:anywhere] break-words text-[var(--heading)]",
          usesDevanagari ? "font-sans font-bold" : "font-display uppercase",
          headlineTierClass
        )}
      >
        <Link
          href={`/article/${article.slug}`}
          className="rounded-sm transition-opacity duration-200 hover:opacity-90"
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
                    "hero-word-mask relative inline-block overflow-visible pr-[0.12em] text-brand-red",
                    isLatinHighlight ? "italic" : "not-italic"
                  )}
                >
                  <span
                    className="hero-word-inner inline-block pr-[0.04em]"
                    style={{ "--word-index": highlightIndex } as CSSProperties}
                  >
                    {segment.text}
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
      <div className="flex flex-wrap items-center gap-3 pt-0.5">
        <span className="text-meta text-muted">
          {formatReadTime(article.readTimeMinutes, locale)}
        </span>
        <span aria-hidden="true" className="h-4 w-px bg-border-strong" />
        <div className="flex items-center gap-2">
          <AuthorAvatar src={article.author.avatar} name={localizedArticle.authorName} size="xs" />
          <span className="text-meta text-[var(--heading)]">
            {messages.hero.by} {localizedArticle.authorName}
          </span>
        </div>
      </div>
    </div>
  );
}
