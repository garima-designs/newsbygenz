"use client";

import { SafeImage } from "@/components/ui/SafeImage";
import { useLocale, useMessages } from "@/i18n/context";
import { localized } from "@/i18n/localized";
import { formatMessage } from "@/i18n/messages";
import { formatReadTime } from "@/lib/formatters";
import type { Article } from "@/types";

interface HeroNextCardProps {
  nextArticle: Article | undefined;
  onSelectNext: () => void;
}

export function HeroNextCard({ nextArticle, onSelectNext }: HeroNextCardProps) {
  const { locale } = useLocale();
  const messages = useMessages();

  if (!nextArticle) return null;

  const localizedArticle = localized(nextArticle, locale);

  return (
    <div className="space-y-2">
      <p className="text-meta text-text">{messages.hero.next}</p>
      <button
        type="button"
        onClick={onSelectNext}
        aria-label={formatMessage(messages.hero.nextStoryAria, { title: localizedArticle.title })}
        className="btn-press group flex min-h-11 w-full max-w-[380px] items-center gap-3 rounded-card-sm border border-border bg-surface-glass p-2.5 text-left shadow-glass backdrop-blur-glass transition-[transform,box-shadow,background-color,border-color] duration-200 ease-[var(--ease-out)] hover:-translate-y-1 hover:border-border-strong hover:bg-surface-glass-strong motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      >
        <span className="relative h-16 w-[100px] shrink-0 overflow-hidden rounded-thumb bg-surface">
          <SafeImage
            src={nextArticle.thumbnail.src}
            alt={nextArticle.thumbnail.alt}
            width={100}
            height={64}
            placeholder={nextArticle.thumbnail.blurDataURL ? "blur" : undefined}
            blurDataURL={nextArticle.thumbnail.blurDataURL}
            sizes="100px"
            className="h-full w-full object-cover transition-transform duration-300 ease-[var(--ease-out)] group-hover:scale-[1.06] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 block font-heading text-sm leading-snug font-bold text-text">
            {localizedArticle.title}
          </span>
          <span className="text-meta mt-1 block text-muted">
            {formatReadTime(nextArticle.readTimeMinutes, locale)}
          </span>
        </span>
      </button>
    </div>
  );
}
