"use client";

import { useLocale, useMessages } from "@/i18n/context";
import { localized } from "@/i18n/localized";
import { formatMessage } from "@/i18n/messages";
import { cn } from "@/lib/utils";
import type { Article } from "@/types";

interface HeroPaginationProps {
  slides: readonly Article[];
  activeIndex: number;
  onSelect: (index: number) => void;
}

export function HeroPagination({ slides, activeIndex, onSelect }: HeroPaginationProps) {
  const { locale } = useLocale();
  const messages = useMessages();

  if (slides.length === 0) return null;

  return (
    <div
      role="group"
      aria-label={messages.hero.selectorAria}
      className="flex flex-wrap items-center gap-2.5"
    >
      {slides.map((slide, index) => {
        const isActive = index === activeIndex;
        const localizedSlide = localized(slide, locale);
        return (
          <button
            key={slide.id}
            type="button"
            onClick={() => onSelect(index)}
            aria-label={formatMessage(messages.hero.showStoryAria, {
              index: index + 1,
              title: localizedSlide.title,
            })}
            aria-current={isActive ? "true" : undefined}
            className={cn(
              "btn-press inline-flex h-11 w-11 items-center justify-center rounded-thumb font-heading text-sm font-bold transition-colors motion-reduce:transition-none md:h-9 md:w-9",
              isActive
                ? "bg-brand-blue text-on-brand shadow-card"
                : "border border-border bg-surface-glass text-text backdrop-blur-glass hover:border-border-strong hover:bg-surface-glass-strong"
            )}
          >
            {index + 1}
          </button>
        );
      })}
    </div>
  );
}
