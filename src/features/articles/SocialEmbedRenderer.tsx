"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink, Play, PlaySquare } from "lucide-react";
import { extractYouTubeVideoId } from "@/lib/youtube";
import {
  EMBED_PROVIDER_LABELS,
  isAllowedEmbedIframeSrc,
  type EmbedProvider,
  type EmbedRenderMode,
} from "@/lib/embeds";
import { cn } from "@/lib/utils";

interface SocialEmbedRendererProps {
  provider: EmbedProvider;
  url: string;
  id: string;
  iframeSrc?: string;
  embedType: EmbedRenderMode;
  aspectRatio: "16/9" | "9/16" | "4/5" | "1/1" | "compact";
  caption?: string;
  align?: "left" | "center" | "right" | "full";
  width?: "sm" | "md" | "lg" | "full";
}

function getWidthClass(width: "sm" | "md" | "lg" | "full"): string {
  switch (width) {
    case "sm":
      return "max-w-sm";
    case "md":
      return "max-w-lg";
    case "lg":
      return "max-w-2xl";
    default:
      return "max-w-full";
  }
}

function getAlignClass(align: "left" | "center" | "right" | "full"): string {
  switch (align) {
    case "left":
      return "mr-auto";
    case "right":
      return "ml-auto";
    case "center":
      return "mx-auto";
    default:
      return "w-full";
  }
}

function getFrameHeightClass(
  aspectRatio: "16/9" | "9/16" | "4/5" | "1/1" | "compact",
  provider: EmbedProvider
): string {
  if (provider === "spotify") {
    return aspectRatio === "compact" ? "h-[152px]" : "h-[352px]";
  }
  if (provider === "soundcloud") {
    return "h-[166px]";
  }
  switch (aspectRatio) {
    case "9/16":
      return "aspect-[9/16] max-h-[620px]";
    case "4/5":
      return "min-h-[420px] sm:min-h-[480px]";
    case "1/1":
      return "aspect-square";
    case "compact":
      return "h-[200px]";
    default:
      return "aspect-video";
  }
}

export function SocialEmbedRenderer({
  provider,
  url,
  id,
  iframeSrc,
  embedType,
  aspectRatio,
  caption,
  align = "center",
  width = "lg",
}: SocialEmbedRendererProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [youtubeActivated, setYoutubeActivated] = useState(false);

  const label = EMBED_PROVIDER_LABELS[provider] || "Embed";
  const hasSafeIframe = Boolean(iframeSrc && isAllowedEmbedIframeSrc(iframeSrc));
  const youtubeId = provider === "youtube" ? extractYouTubeVideoId(url || iframeSrc || id) : null;
  const resolvedIframeSrc =
    youtubeActivated && youtubeId && iframeSrc
      ? `${iframeSrc}${iframeSrc.includes("?") ? "&" : "?"}autoplay=1`
      : iframeSrc;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      const raf = requestAnimationFrame(() => setInView(true));
      return () => cancelAnimationFrame(raf);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: "220px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Timeout graceful fallback if third-party iframe never finishes loading cleanly
  useEffect(() => {
    if (!inView || loaded || failed || !hasSafeIframe || embedType === "link-card") return;
    const timer = window.setTimeout(() => {
      // Do not destroy already rendered iframes; only reveal clean fallback bar below if slow
      setLoaded((prev) => prev || true);
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [inView, loaded, failed, hasSafeIframe, embedType]);

  const wrapperClasses = cn(
    "my-6 w-full",
    getWidthClass(width),
    align === "full" ? "w-full max-w-full" : getAlignClass(align)
  );

  const frameSizeClass = getFrameHeightClass(aspectRatio, provider);

  return (
    <figure ref={containerRef} className={wrapperClasses}>
      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card print:hidden">
        <div className="flex items-center justify-between border-b border-border bg-surface-muted/50 px-3.5 py-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-text">
            <PlaySquare className="h-3.5 w-3.5 text-brand-red" />
            {label}
          </span>
          {url && (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex items-center gap-1 font-medium text-link hover:underline"
            >
              Open original
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        {hasSafeIframe && !failed && embedType !== "link-card" ? (
          provider === "youtube" && youtubeId && !youtubeActivated ? (
            <button
              type="button"
              onClick={() => setYoutubeActivated(true)}
              aria-label={caption ? `Play YouTube video: ${caption}` : "Play YouTube video"}
              className={cn(
                "group relative flex w-full items-center justify-center overflow-hidden bg-[#0b1224] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                frameSizeClass
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`}
                alt={caption || "YouTube video thumbnail"}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover opacity-90 transition-opacity duration-200 group-hover:opacity-100"
              />
              <span className="absolute inline-flex h-14 w-14 items-center justify-center rounded-full bg-brand-red text-on-brand shadow-lg transition-transform duration-200 group-hover:scale-105">
                <Play className="ml-0.5 h-6 w-6 fill-current" />
              </span>
            </button>
          ) : (
            <div className={cn("relative w-full bg-surface-muted/30", frameSizeClass)}>
              {(!inView || !loaded) && (
                <div
                  aria-hidden="true"
                  className="motion-shimmer absolute inset-0 flex items-center justify-center bg-surface-muted/40 p-4 text-xs text-muted"
                >
                  Loading {label} embed...
                </div>
              )}
              {(youtubeActivated || inView) && resolvedIframeSrc && (
                <iframe
                  src={resolvedIframeSrc}
                  title={`${label} embed ${id}`}
                  loading="lazy"
                  allowFullScreen
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox"
                  className="relative z-10 h-full w-full border-0"
                  onLoad={() => setLoaded(true)}
                  onError={() => setFailed(true)}
                />
              )}
            </div>
          )
        ) : (
          <a
            href={url || "#"}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="flex flex-col gap-1.5 p-5 transition-colors hover:bg-surface-muted/40"
          >
            <span className="text-xs font-bold tracking-wider text-brand-red uppercase">
              {label} Embed
            </span>
            <span className="font-heading text-base font-bold break-all text-text">
              {url || id}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-link">
              View post directly on {label}
              <ExternalLink className="h-3.5 w-3.5" />
            </span>
          </a>
        )}
      </div>

      {/* Print / reader-friendly URL fallback */}
      {url && (
        <div className="hidden rounded-xl border border-border p-3 text-xs text-text print:block">
          <strong>{label} Embed:</strong> {url}
        </div>
      )}

      {caption && (
        <figcaption className="mt-2 text-center text-xs leading-relaxed text-muted">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
