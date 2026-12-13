"use client";

import Link from "next/link";
import { SafeImage } from "@/components/ui/SafeImage";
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
  const { x, y } = article.heroImage.focalPoint;

  return (
    <Link
      href={`/article/${article.slug}`}
      className={cn(
        "group flex min-h-11 items-center gap-[var(--space-3)] rounded-[var(--radius-card)] border border-border bg-surface-glass px-[var(--space-3)] py-2.5 shadow-glass backdrop-blur-glass transition-[transform,box-shadow,background-color,border-color] duration-200 ease-[var(--ease-out)] hover:-translate-y-[3px] hover:border-border-strong hover:bg-surface-glass-strong active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:translate-y-0 2xl:p-[var(--space-3)]",
        className
      )}
    >
      <span className="relative aspect-video w-[104px] shrink-0 overflow-hidden rounded-[var(--radius-thumb)] bg-surface 2xl:w-[112px]">
        <SafeImage
          src={article.thumbnail.src}
          alt={article.thumbnail.alt}
          fill
          placeholder={article.thumbnail.blurDataURL ? "blur" : undefined}
          blurDataURL={article.thumbnail.blurDataURL}
          sizes="112px"
          className="object-cover transition-transform duration-300 ease-[var(--ease-out)] group-hover:scale-[1.06] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          style={{ objectPosition: `${x}% ${y}%` }}
        />
      </span>
      <span aria-hidden="true" className="hidden h-12 w-px shrink-0 bg-border sm:block" />
      <span className="min-w-0 flex-1">
        <span className="text-card-title block py-[0.04em] leading-[1.24] text-text">
          {localizedArticle.title}
        </span>
        <span className="mt-1.5 flex items-center justify-between gap-[var(--space-2)]">
          <span className="text-meta block text-muted">
            {formatReadTime(article.readTimeMinutes, locale)}
          </span>
          <span
            aria-hidden="true"
            className="-translate-x-1 text-xs font-bold text-brand-red opacity-0 transition-[opacity,transform] duration-200 group-hover:translate-x-0 group-hover:opacity-100 motion-reduce:hidden"
          >
            →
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
  const leadFocal = leadArticle?.heroImage.focalPoint ?? { x: 50, y: 50 };

  return (
    <aside
      aria-label={messages.hero.sideAria}
      className="w-full shrink-0 lg:flex lg:min-h-0 lg:w-[clamp(360px,30%,480px)] lg:flex-col lg:justify-start"
    >
      {/* Mobile <768px: vertical list of compact horizontal cards */}
      <div className="flex flex-col gap-[var(--space-4)] md:hidden">
        {articles.map((article) => (
          <CompactSideCard key={article.id} article={article} />
        ))}
      </div>

      {/* Tablet 768-1023px (2-col grid) & Desktop >=1024px (vertical stack: 1 large + 1-2 compact based on height) */}
      <div className="hidden gap-[var(--space-3)] md:grid md:grid-cols-2 lg:flex lg:min-h-0 lg:flex-col lg:gap-[var(--space-3)] 2xl:gap-[var(--space-4)]">
        {leadArticle && localizedLead && (
          <Link
            href={`/article/${leadArticle.slug}`}
            className="group block rounded-[var(--radius-card)] border border-border bg-surface-glass p-[var(--space-3)] shadow-glass backdrop-blur-glass transition-[transform,box-shadow,background-color,border-color] duration-200 ease-[var(--ease-out)] hover:-translate-y-[3px] hover:border-border-strong hover:bg-surface-glass-strong active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:translate-y-0 md:col-span-2 lg:col-span-1 2xl:p-[var(--space-4)]"
          >
            <div className="relative aspect-video w-full overflow-hidden rounded-[var(--radius-thumb)] bg-surface lg:aspect-auto lg:h-[clamp(140px,22svh,220px)]">
              <SafeImage
                src={leadArticle.thumbnail.src}
                alt={leadArticle.thumbnail.alt}
                fill
                placeholder={leadArticle.thumbnail.blurDataURL ? "blur" : undefined}
                blurDataURL={leadArticle.thumbnail.blurDataURL}
                sizes="(max-width: 1024px) 92vw, 480px"
                className="object-cover transition-transform duration-300 ease-[var(--ease-out)] group-hover:scale-[1.06] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                style={{ objectPosition: `${leadFocal.x}% ${leadFocal.y}%` }}
              />
            </div>
            <h2 className="text-card-title-lg mt-2.5 py-[0.04em] leading-[1.28] text-text 2xl:mt-[var(--space-3)]">
              {localizedLead.title}
            </h2>
            <p className="text-body mt-1 line-clamp-3 text-[13px] leading-[1.36] text-muted">
              {localizedLead.excerpt}
            </p>
            <div className="mt-1.5 flex items-center justify-between gap-[var(--space-2)] 2xl:mt-[var(--space-2)]">
              <p className="text-meta text-muted">
                {formatReadTime(leadArticle.readTimeMinutes, locale)}
              </p>
              <span
                aria-hidden="true"
                className="-translate-x-1 text-xs font-bold text-brand-red opacity-0 transition-[opacity,transform] duration-200 group-hover:translate-x-0 group-hover:opacity-100 motion-reduce:hidden"
              >
                →
              </span>
            </div>
          </Link>
        )}

        {restArticles.map((article, idx) => (
          <CompactSideCard
            key={article.id}
            article={article}
            className={idx >= 1 ? "lg:[@media(max-height:799px)]:hidden" : undefined}
          />
        ))}
      </div>
    </aside>
  );
}
