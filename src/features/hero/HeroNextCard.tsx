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
  const x = nextArticle.heroImage.focalPoint?.x ?? 55;
  const y = nextArticle.heroImage.focalPoint?.y ?? 30;

  return (
    <div className="space-y-2">
      <p className="text-meta font-bold text-text">{messages.hero.next}</p>
      <button
        type="button"
        onClick={onSelectNext}
        aria-label={`${localizedArticle.title} — ${formatMessage(messages.hero.nextStoryAria, { title: localizedArticle.title })}`}
        className="group flex min-h-11 w-full max-w-[430px] items-center gap-3.5 rounded-[18px] border border-[var(--site-card-glass-border)] bg-[var(--site-card-glass)] p-3 text-left shadow-[var(--site-card-glass-shadow)] backdrop-blur-md transition-[background-color,border-color,box-shadow] duration-200 ease-[var(--ease-out)] hover:border-[var(--site-card-glass-border-hover)] hover:bg-[var(--site-card-glass-hover)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none sm:rounded-[20px]"
      >
        <span className="relative aspect-[16/10] w-[108px] shrink-0 overflow-hidden rounded-[12px] bg-bg-elevated">
          <SafeImage
            src={nextArticle.thumbnail.src}
            alt={nextArticle.thumbnail.alt}
            fill
            loading="lazy"
            placeholder={nextArticle.thumbnail.blurDataURL ? "blur" : undefined}
            blurDataURL={nextArticle.thumbnail.blurDataURL}
            sizes="108px"
            className="object-cover"
            style={{ objectPosition: `${x}% ${y}%` }}
          />
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 block py-[0.04em] font-heading text-sm leading-[1.32] font-bold text-[var(--heading)] transition-colors duration-200 group-hover:text-brand-red">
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
