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
  autoplay?: boolean;
  intervalMs?: number;
}

export function HeroPagination({ slides, activeIndex, onSelect }: HeroPaginationProps) {
  const { locale } = useLocale();
  const messages = useMessages();

  if (slides.length <= 1) return null;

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
              "btn-press inline-flex h-9 w-9 items-center justify-center rounded-[11px] font-heading text-xs font-bold backdrop-blur-md transition-[background-color,border-color,color,transform] duration-200 ease-[var(--ease-out)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none sm:h-10 sm:w-10 sm:rounded-[12px] sm:text-sm",
              isActive
                ? "bg-brand-blue text-on-brand shadow-sm"
                : "border border-border bg-[var(--site-control-glass)] text-text hover:border-border-strong hover:bg-[var(--site-control-glass-hover)]"
            )}
          >
            <span>{index + 1}</span>
          </button>
        );
      })}
    </div>
  );
}
