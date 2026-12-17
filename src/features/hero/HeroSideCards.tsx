"use client";

import Link from "next/link";
import { AdaptiveEditorialImage } from "@/components/ui/AdaptiveEditorialImage";
import { useLocale, useMessages } from "@/i18n/context";
import { localized } from "@/i18n/localized";
import { formatReadTime } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { Article } from "@/types";

interface HeroSideCardsProps {
  articles: readonly Article[];
}

function CompactSideCard({ article, className }: { article: Article; className?: string }) {
  const { locale } = useLocale();
  const localizedArticle = localized(article, locale);

  return (
    <Link
      href={`/article/${article.slug}`}
      className={cn(
        "group flex min-h-11 items-center gap-3 rounded-[18px] border border-[var(--site-card-glass-border)] bg-[var(--site-card-glass)] p-3 shadow-[var(--site-card-glass-shadow)] backdrop-blur-md transition-[background-color,border-color,box-shadow] duration-200 ease-[var(--ease-out)] hover:border-[var(--site-card-glass-border-hover)] hover:bg-[var(--site-card-glass-hover)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none sm:rounded-[20px]",
        className
      )}
    >
      <span className="relative aspect-[16/10] w-[100px] shrink-0 overflow-hidden rounded-[12px] bg-bg-elevated 2xl:w-[112px]">
        <AdaptiveEditorialImage
          article={article}
          src={article.thumbnail.src}
          alt={article.thumbnail.alt}
          blurDataURL={article.thumbnail.blurDataURL}
          loading="lazy"
          sizes="112px"
        />
      </span>
      <span aria-hidden="true" className="hidden h-11 w-px shrink-0 bg-border sm:block" />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block py-[0.04em] font-heading text-[14px] leading-[1.3] font-bold text-[var(--heading)] transition-colors duration-200 group-hover:text-brand-red sm:text-[14.5px]">
          {localizedArticle.title}
        </span>
        <span className="mt-1.5 block">
          <span className="text-meta block text-muted">
            {formatReadTime(article.readTimeMinutes, locale)}
          </span>
        </span>
      </span>
    </Link>
  );
}

export function HeroSideCards({ articles }: HeroSideCardsProps) {
  const { locale } = useLocale();
  const messages = useMessages();

  if (articles.length === 0) return null;

  const [leadArticle, ...restArticles] = articles;
  const localizedLead = leadArticle ? localized(leadArticle, locale) : null;

  return (
    <aside
      aria-label={messages.hero.sideAria}
      className="w-full shrink-0 xl:flex xl:min-h-0 xl:w-[clamp(350px,29%,460px)] xl:flex-col xl:justify-center"
    >
      {/* Mobile & Tablet (<1280px): Compact horizontal swipeable thumbnail rail so Shows is immediately reachable */}
      <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 xl:hidden">
        {articles.map((article) => (
          <CompactSideCard
            key={article.id}
            article={article}
            className="w-[82vw] max-w-[320px] shrink-0 snap-start sm:w-[300px]"
          />
        ))}
      </div>

      {/* Desktop >=1280px: 1 Large Frosted Glass Card + up to 2 Compact Frosted Glass Cards */}
      <div className="hidden xl:flex xl:min-h-0 xl:flex-col xl:gap-3.5">
        {leadArticle && localizedLead && (
          <Link
            href={`/article/${leadArticle.slug}`}
            className="group block rounded-[22px] border border-[var(--site-card-glass-border)] bg-[var(--site-card-glass)] p-3.5 shadow-[var(--site-card-glass-shadow)] backdrop-blur-md transition-[background-color,border-color,box-shadow] duration-200 ease-[var(--ease-out)] hover:border-[var(--site-card-glass-border-hover)] hover:bg-[var(--site-card-glass-hover)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none 2xl:p-4"
          >
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[14px] bg-bg-elevated xl:aspect-auto xl:h-[clamp(138px,21svh,210px)]">
              <AdaptiveEditorialImage
                article={leadArticle}
                src={leadArticle.thumbnail.src}
                alt={leadArticle.thumbnail.alt}
                blurDataURL={leadArticle.thumbnail.blurDataURL}
                loading="lazy"
                sizes="(max-width: 1280px) 92vw, 440px"
              />
            </div>
            <h2 className="mt-3 line-clamp-2 py-[0.04em] font-heading text-[18px] leading-[1.28] font-bold text-[var(--heading)] transition-colors duration-200 group-hover:text-brand-red 2xl:text-[19px]">
              {localizedLead.title}
            </h2>
            {localizedLead.excerpt && (
              <p className="mt-1.5 line-clamp-3 text-[13.5px] leading-[1.48] text-[var(--text-secondary)]">
                {localizedLead.excerpt}
              </p>
            )}
            <p className="text-meta mt-2.5 text-muted">
              {formatReadTime(leadArticle.readTimeMinutes, locale)}
            </p>
          </Link>
        )}

        {restArticles.map((article, idx) => (
          <CompactSideCard
            key={article.id}
            article={article}
            className={idx >= 1 ? "xl:[@media(max-height:739px)]:hidden" : undefined}
          />
        ))}
      </div>
    </aside>
  );
}
