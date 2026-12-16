"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Images } from "lucide-react";
import { SafeImage } from "@/components/ui/SafeImage";
import { cn } from "@/lib/utils";

export interface GalleryBlockItem {
  src: string;
  alt: string;
  caption?: string;
  width?: number;
  height?: number;
}

interface GalleryBlockRendererProps {
  items: GalleryBlockItem[];
  layout?: "carousel" | "grid";
  caption?: string;
}

export function GalleryBlockRenderer({
  items,
  layout = "carousel",
  caption,
}: GalleryBlockRendererProps) {
  const [index, setIndex] = useState(0);

  if (!items || items.length === 0) return null;

  if (layout === "grid" || items.length === 1) {
    return (
      <figure className="my-7 w-full">
        <div
          className={cn(
            "grid gap-3",
            items.length === 1
              ? "grid-cols-1"
              : items.length === 2
                ? "grid-cols-1 sm:grid-cols-2"
                : "grid-cols-1 sm:grid-cols-2 md:grid-cols-3"
          )}
        >
          {items.map((item, idx) => (
            <div
              key={`${item.src}-${idx}`}
              className="overflow-hidden rounded-xl border border-border bg-surface shadow-card"
            >
              <div className="relative aspect-[4/3] w-full bg-bg-elevated">
                <SafeImage
                  src={item.src}
                  alt={item.alt || `Gallery image ${idx + 1}`}
                  fill
                  loading="lazy"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 420px"
                  className="object-contain"
                />
              </div>
              {item.caption && (
                <p className="border-t border-border px-3 py-2 text-xs text-muted">
                  {item.caption}
                </p>
              )}
            </div>
          ))}
        </div>
        {caption && (
          <figcaption className="mt-2.5 text-center text-xs leading-relaxed text-muted">
            {caption}
          </figcaption>
        )}
      </figure>
    );
  }

  const safeIndex = ((index % items.length) + items.length) % items.length;
  const active = items[safeIndex]!;

  return (
    <figure className="my-7 w-full">
      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
        <div className="relative h-[52svh] max-h-[560px] min-h-[260px] w-full bg-bg-elevated">
          <SafeImage
            src={active.src}
            alt={active.alt || `Slide ${safeIndex + 1}`}
            fill
            loading="lazy"
            sizes="(max-width: 768px) 100vw, 720px"
            className="object-contain"
          />
          <button
            type="button"
            onClick={() => setIndex((i) => (i - 1 + items.length) % items.length)}
            aria-label="Previous gallery image"
            className="absolute top-1/2 left-3 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-bg/85 text-text shadow-md backdrop-blur transition hover:scale-105"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setIndex((i) => (i + 1) % items.length)}
            aria-label="Next gallery image"
            className="absolute top-1/2 right-3 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-bg/85 text-text shadow-md backdrop-blur transition hover:scale-105"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
          <div className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-bg/85 px-2.5 py-1 text-xs font-semibold text-text backdrop-blur">
            <Images className="h-3.5 w-3.5 text-brand-red" />
            {safeIndex + 1} / {items.length}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-2.5">
          <p className="min-w-0 flex-1 text-xs text-muted">
            {active.caption || `Photo ${safeIndex + 1}`}
          </p>
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Gallery slides">
            {items.map((_, dotIdx) => (
              <button
                key={dotIdx}
                type="button"
                role="tab"
                aria-label={`View slide ${dotIdx + 1}`}
                aria-selected={dotIdx === safeIndex}
                onClick={() => setIndex(dotIdx)}
                className={cn(
                  "h-2 w-5 origin-center rounded-full transition-[transform,background-color] duration-200",
                  dotIdx === safeIndex
                    ? "scale-x-100 bg-brand-red"
                    : "scale-x-[0.4] bg-border hover:bg-muted"
                )}
              />
            ))}
          </div>
        </div>
      </div>

      {caption && (
        <figcaption className="mt-2.5 text-center text-xs leading-relaxed text-muted">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
