"use client";

import { cn } from "@/lib/utils";
import type { Article } from "@/types";

interface HeroPaginationProps {
  slides: readonly Article[];
  activeIndex: number;
  onSelect: (index: number) => void;
}

export function HeroPagination({ slides, activeIndex, onSelect }: HeroPaginationProps) {
  if (slides.length === 0) return null;

  return (
    <div
      role="group"
      aria-label="Featured story selector"
      className="flex flex-wrap items-center gap-2.5"
    >
      {slides.map((slide, index) => {
        const isActive = index === activeIndex;
        return (
          <button
            key={slide.id}
            type="button"
            onClick={() => onSelect(index)}
            aria-label={`Show featured story ${index + 1}: ${slide.title}`}
            aria-current={isActive ? "true" : undefined}
            className={cn(
              "inline-flex h-11 w-11 items-center justify-center rounded-thumb font-heading text-sm font-bold transition-colors motion-reduce:transition-none md:h-9 md:w-9",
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
