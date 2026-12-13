"use client";

import type { CSSProperties } from "react";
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

export function HeroPagination({
  slides,
  activeIndex,
  onSelect,
  autoplay = true,
  intervalMs = 6000,
}: HeroPaginationProps) {
  const { locale } = useLocale();
  const messages = useMessages();

  if (slides.length <= 1) return null;

  return (
    <div
      role="group"
      aria-label={messages.hero.selectorAria}
      className="flex flex-wrap items-center gap-[var(--space-3)]"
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
              "btn-press relative inline-flex h-7 min-w-6 items-center justify-center overflow-hidden rounded-full font-heading text-sm font-bold transition-[transform,background-color,border-color,color,box-shadow] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none md:h-10 md:w-10 md:min-w-0 md:rounded-[var(--radius-control)]",
              isActive
                ? "md:scale-105 md:bg-brand-blue md:text-on-brand md:shadow-card"
                : "md:border md:border-border md:bg-surface-glass-strong md:text-text md:hover:border-border-strong md:hover:bg-surface"
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "block h-2.5 rounded-full transition-all duration-200 md:hidden",
                isActive ? "w-7 bg-brand-blue" : "w-2.5 bg-[var(--dot-inactive)]"
              )}
            />
            <span className="hidden md:inline">{index + 1}</span>
            {isActive && autoplay && (
              <span
                key={`progress-${slide.id}-${activeIndex}`}
                aria-hidden="true"
                className="animate-hero-progress pointer-events-none absolute inset-x-1.5 bottom-1 hidden h-[2.5px] rounded-full bg-brand-yellow md:block"
                style={{ "--hero-autoplay-ms": `${intervalMs}ms` } as CSSProperties}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
