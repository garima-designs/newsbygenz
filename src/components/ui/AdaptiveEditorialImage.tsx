"use client";

import { useState, type CSSProperties, type SyntheticEvent } from "react";
import { SafeImage } from "@/components/ui/SafeImage";
import {
  resolveArticleImagePresentation,
  type EditorialImagePresentation,
} from "@/lib/editorialMedia";
import { cn } from "@/lib/utils";
import type { Article } from "@/types";

interface AdaptiveEditorialImageProps {
  article: Pick<Article, "slug" | "heroImageStyle" | "heroImage" | "thumbnail">;
  src: string;
  alt: string;
  blurDataURL?: string;
  sizes: string;
  priority?: boolean;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
  variant?: "hero" | "card";
  focalPoint?: { x: number; y: number };
  className?: string;
  onPresentationChange?: (presentation: EditorialImagePresentation) => void;
}

export function AdaptiveEditorialImage({
  article,
  src,
  alt,
  blurDataURL,
  sizes,
  priority = false,
  loading,
  fetchPriority,
  variant = "card",
  focalPoint,
  className,
  onPresentationChange,
}: AdaptiveEditorialImageProps) {
  const [naturalRatio, setNaturalRatio] = useState<number | null>(null);
  const presentation = resolveArticleImagePresentation(article, naturalRatio);

  function handleLoad(event: SyntheticEvent<HTMLImageElement>) {
    const img = event.currentTarget;
    if (!img.naturalWidth || !img.naturalHeight) return;
    const ratio = img.naturalWidth / img.naturalHeight;
    setNaturalRatio(ratio);
    const nextPres = resolveArticleImagePresentation(article, ratio);
    onPresentationChange?.(nextPres);
  }

  const rawX = focalPoint?.x ?? article.heroImage?.focalPoint?.x ?? 55;
  const rawY = focalPoint?.y ?? article.heroImage?.focalPoint?.y ?? 28;
  const objectPos = `${Math.max(20, Math.min(80, rawX))}% ${Math.max(12, Math.min(60, rawY))}%`;

  if (presentation.cropMode === "center-poster") {
    return (
      <div
        className={cn(
          "relative flex h-full w-full items-center justify-center overflow-hidden",
          variant === "card" ? "bg-bg-elevated" : "bg-transparent"
        )}
      >
        <div
          className={cn(
            "relative h-full overflow-hidden",
            variant === "hero" ? "aspect-[2/3] max-h-full max-w-full" : "aspect-[2/3] max-h-full"
          )}
          style={
            variant === "hero"
              ? {
                  WebkitMaskImage:
                    "linear-gradient(90deg, transparent 0%, #000 10%, #000 90%, transparent 100%)",
                  maskImage:
                    "linear-gradient(90deg, transparent 0%, #000 10%, #000 90%, transparent 100%)",
                }
              : undefined
          }
        >
          <SafeImage
            src={src}
            alt={alt}
            fill
            priority={priority}
            loading={loading}
            fetchPriority={fetchPriority}
            placeholder={blurDataURL ? "blur" : undefined}
            blurDataURL={blurDataURL}
            sizes={sizes}
            onLoad={handleLoad}
            className={cn("scale-[1.03] object-cover object-center", className)}
          />
        </div>
      </div>
    );
  }

  if (presentation.cropMode === "contain") {
    return (
      <div
        className={cn(
          "relative flex h-full w-full items-center justify-center overflow-hidden",
          variant === "card" ? "bg-bg-elevated p-2" : "bg-transparent p-1 sm:p-3"
        )}
        style={
          variant === "hero"
            ? {
                WebkitMaskImage:
                  "linear-gradient(90deg, transparent 0%, #000 6%, #000 94%, transparent 100%)",
                maskImage:
                  "linear-gradient(90deg, transparent 0%, #000 6%, #000 94%, transparent 100%)",
              }
            : undefined
        }
      >
        <SafeImage
          src={src}
          alt={alt}
          fill
          priority={priority}
          loading={loading}
          fetchPriority={fetchPriority}
          placeholder={blurDataURL ? "blur" : undefined}
          blurDataURL={blurDataURL}
          sizes={sizes}
          onLoad={handleLoad}
          className={cn("object-contain", className)}
        />
      </div>
    );
  }

  return (
    <SafeImage
      src={src}
      alt={alt}
      fill
      priority={priority}
      loading={loading}
      fetchPriority={fetchPriority}
      placeholder={blurDataURL ? "blur" : undefined}
      blurDataURL={blurDataURL}
      sizes={sizes}
      onLoad={handleLoad}
      className={cn("object-cover", className)}
      style={{ objectPosition: objectPos } as CSSProperties}
    />
  );
}
