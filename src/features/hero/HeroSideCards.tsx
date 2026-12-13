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
      className="w-full shrink-0 xl:flex xl:min-h-0 xl:w-[clamp(360px,30%,480px)] xl:flex-col xl:justify-start"
    >
      {/* Phone (<768px) & Tablet (768-1279px): horizontal scroll-snap row of swipeable side cards */}
      <div className="no-scrollbar flex snap-x snap-mandatory gap-[var(--space-4)] overflow-x-auto pb-2 xl:hidden">
        {articles.map((article) => {
          const localizedArticle = localized(article, locale);
          const { x, y } = article.heroImage.focalPoint;
          return (
            <Link
              key={article.id}
              href={`/article/${article.slug}`}
              className="group flex w-[80%] shrink-0 snap-start flex-col overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface-glass p-[var(--space-3)] shadow-glass backdrop-blur-glass active:scale-[0.98] sm:w-[46%] md:w-[310px]"
            >
              <div className="relative aspect-[3/2] w-full overflow-hidden rounded-[var(--radius-thumb)] bg-surface">
                <SafeImage
                  src={article.thumbnail.src}
                  alt={article.thumbnail.alt}
                  fill
                  sizes="(max-width: 767px) 80vw, 310px"
                  className="card-interactive-img object-cover"
                  style={{ objectPosition: `${x}% ${y}%` }}
                />
              </div>
              <h3 className="text-card-title mt-3 line-clamp-3 py-[0.04em] text-text">
                {localizedArticle.title}
              </h3>
              <p className="text-meta mt-auto pt-2.5 text-muted">
                {formatReadTime(article.readTimeMinutes, locale)}
              </p>
            </Link>
          );
        })}
      </div>

      {/* Desktop >=1280px (vertical stack: 1 large + 1-2 compact based on available viewport height) */}
      <div className="hidden xl:flex xl:min-h-0 xl:flex-col xl:gap-[var(--space-3)] 2xl:gap-[var(--space-4)]">
        {leadArticle && localizedLead && (
          <Link
            href={`/article/${leadArticle.slug}`}
            className="group block rounded-[var(--radius-card)] border border-border bg-surface-glass p-[var(--space-3)] shadow-glass backdrop-blur-glass transition-[transform,box-shadow,background-color,border-color] duration-200 ease-[var(--ease-out)] hover:-translate-y-[3px] hover:border-border-strong hover:bg-surface-glass-strong active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:translate-y-0 2xl:p-[var(--space-4)]"
          >
            <div className="relative aspect-video w-full overflow-hidden rounded-[var(--radius-thumb)] bg-surface xl:aspect-auto xl:h-[clamp(140px,22svh,220px)]">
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
            className={idx >= 1 ? "xl:[@media(max-height:799px)]:hidden" : undefined}
          />
        ))}
      </div>
    </aside>
  );
}
