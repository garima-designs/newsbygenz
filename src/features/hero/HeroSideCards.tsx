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

  return (
    <Link
      href={`/article/${article.slug}`}
      className={cn(
        "group flex min-h-11 items-center gap-3 rounded-card border border-border bg-surface-glass p-3 shadow-glass backdrop-blur-glass transition-[transform,box-shadow,background-color,border-color] duration-200 ease-[var(--ease-out)] hover:-translate-y-1.5 hover:border-border-strong hover:bg-surface-glass-strong active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        className
      )}
    >
      <span className="relative h-[68px] w-[108px] shrink-0 overflow-hidden rounded-thumb bg-surface">
        <SafeImage
          src={article.thumbnail.src}
          alt={article.thumbnail.alt}
          width={108}
          height={68}
          placeholder={article.thumbnail.blurDataURL ? "blur" : undefined}
          blurDataURL={article.thumbnail.blurDataURL}
          sizes="108px"
          className="h-full w-full object-cover transition-transform duration-300 ease-[var(--ease-out)] group-hover:scale-[1.06] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      </span>
      <span aria-hidden="true" className="hidden h-11 w-px shrink-0 bg-border sm:block" />
      <span className="min-w-0 flex-1">
        <span className="text-card-title line-clamp-2 block text-text">
          {localizedArticle.title}
        </span>
        <span className="mt-1.5 flex items-center justify-between gap-2">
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

  return (
    <aside aria-label={messages.hero.sideAria} className="w-full lg:w-[330px] xl:w-[384px]">
      {/* Mobile <768px: vertical list of compact horizontal cards */}
      <div className="flex flex-col gap-3 md:hidden">
        {articles.map((article) => (
          <CompactSideCard key={article.id} article={article} />
        ))}
      </div>

      {/* Tablet 768-1023px (2-col grid) & Desktop >=1024px (vertical stack: 1 large + 2 compact) */}
      <div className="hidden gap-3.5 md:grid md:grid-cols-2 lg:flex lg:flex-col">
        {leadArticle && localizedLead && (
          <Link
            href={`/article/${leadArticle.slug}`}
            className="group block rounded-card border border-border bg-surface-glass p-3.5 shadow-glass backdrop-blur-glass transition-[transform,box-shadow,background-color,border-color] duration-200 ease-[var(--ease-out)] hover:-translate-y-1.5 hover:border-border-strong hover:bg-surface-glass-strong active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:translate-y-0 md:col-span-2 lg:col-span-1"
          >
            <div className="relative aspect-video w-full overflow-hidden rounded-[12px] bg-surface">
              <SafeImage
                src={leadArticle.thumbnail.src}
                alt={leadArticle.thumbnail.alt}
                fill
                placeholder={leadArticle.thumbnail.blurDataURL ? "blur" : undefined}
                blurDataURL={leadArticle.thumbnail.blurDataURL}
                sizes="(max-width: 1024px) 92vw, 384px"
                className="object-cover transition-transform duration-300 ease-[var(--ease-out)] group-hover:scale-[1.06] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              />
            </div>
            <h2 className="text-card-title-lg mt-3 line-clamp-2 text-text">
              {localizedLead.title}
            </h2>
            <p className="text-body mt-1.5 line-clamp-3 text-[13px] leading-snug text-muted">
              {localizedLead.excerpt}
            </p>
            <div className="mt-3 flex items-center justify-between gap-2">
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

        {restArticles.map((article) => (
          <CompactSideCard key={article.id} article={article} />
        ))}
      </div>
    </aside>
  );
}
