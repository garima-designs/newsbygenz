"use client";

import { SafeImage } from "@/components/ui/SafeImage";
import { formatReadTime } from "@/lib/formatters";
import type { Article } from "@/types";

interface HeroNextCardProps {
  nextArticle: Article | undefined;
  onSelectNext: () => void;
}

export function HeroNextCard({ nextArticle, onSelectNext }: HeroNextCardProps) {
  if (!nextArticle) return null;

  return (
    <div className="space-y-2">
      <p className="text-meta text-text">NEXT</p>
      <button
        type="button"
        onClick={onSelectNext}
        aria-label={`Next featured story: ${nextArticle.title}`}
        className="group flex min-h-11 w-full max-w-[380px] items-center gap-3 rounded-card-sm border border-border bg-surface-glass p-2.5 text-left shadow-glass backdrop-blur-glass transition-colors hover:border-border-strong hover:bg-surface-glass-strong motion-reduce:transition-none"
      >
        <span className="relative h-16 w-[100px] shrink-0 overflow-hidden rounded-thumb bg-surface">
          <SafeImage
            src={nextArticle.thumbnail.src}
            alt={nextArticle.thumbnail.alt}
            width={100}
            height={64}
            sizes="100px"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 block font-heading text-sm leading-snug font-bold text-text">
            {nextArticle.title}
          </span>
          <span className="text-meta mt-1 block text-muted">
            {formatReadTime(nextArticle.readTimeMinutes)}
          </span>
        </span>
      </button>
    </div>
  );
}
