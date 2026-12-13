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
  const x = nextArticle.heroImage.focalPoint?.x ?? 60;
  const y = nextArticle.heroImage.focalPoint?.y ?? 30;

  return (
    <div className="space-y-[var(--space-2)]">
      <p className="text-meta text-text">{messages.hero.next}</p>
      <button
        type="button"
        onClick={onSelectNext}
        aria-label={`${localizedArticle.title} — ${formatMessage(messages.hero.nextStoryAria, { title: localizedArticle.title })}`}
        className="btn-press group flex min-h-11 w-full max-w-[420px] items-center gap-[var(--space-3)] rounded-[var(--radius-card)] border border-border bg-surface-glass p-[var(--space-3)] text-left shadow-glass backdrop-blur-glass transition-[transform,box-shadow,background-color,border-color] duration-200 ease-[var(--ease-out)] hover:-translate-y-[3px] hover:border-border-strong hover:bg-surface-glass-strong motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      >
        <span className="relative aspect-video w-[104px] shrink-0 overflow-hidden rounded-[var(--radius-thumb)] bg-surface">
          <SafeImage
            src={nextArticle.thumbnail.src}
            alt={nextArticle.thumbnail.alt}
            fill
            placeholder={nextArticle.thumbnail.blurDataURL ? "blur" : undefined}
            blurDataURL={nextArticle.thumbnail.blurDataURL}
            sizes="104px"
            className="object-cover transition-transform duration-300 ease-[var(--ease-out)] group-hover:scale-[1.06] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
            style={{ objectPosition: `${x}% ${y}%` }}
          />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block py-[0.06em] font-heading text-sm leading-[1.35] font-bold text-text">
            {localizedArticle.title}
          </span>
          <span className="text-meta mt-1.5 block text-muted">
            {formatReadTime(nextArticle.readTimeMinutes, locale)}
          </span>
        </span>
      </button>
    </div>
  );
}
